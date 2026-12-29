import { expect, test, type Locator, type Page } from "@playwright/test";
import { fallbackJob } from "../../src/data/chenxi-jobs";
import { partnerIds, partners } from "../../src/data/love-partners";
import { enterChenxi } from "../../src/game/chenxi";
import { createSave } from "../../src/game/saves";

const city = enterChenxi(
  createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
);
const fixtureScene = {
  id: "partner-layout",
  scene: "classroom",
  lines: [{ who: "{戀人}", text: "等你有空，我們再去公園散步。" }],
};

async function geometry(page: Page, image: Locator, dialogue: Locator) {
  await expect(image).toBeInViewport({ ratio: 1 });
  const layout = await image.evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const box = img.getBoundingClientRect();
    const naturalRatio = img.naturalWidth / img.naturalHeight;
    let unclipped = true;
    for (
      let ancestor = img.parentElement;
      ancestor;
      ancestor = ancestor.parentElement
    ) {
      const { overflowX, overflowY } = getComputedStyle(ancestor);
      const bounds = ancestor.getBoundingClientRect();
      if (["hidden", "clip", "auto", "scroll"].includes(overflowX))
        unclipped &&=
          box.left >= bounds.left - 1 && box.right <= bounds.right + 1;
      if (["hidden", "clip", "auto", "scroll"].includes(overflowY))
        unclipped &&=
          box.top >= bounds.top - 1 && box.bottom <= bounds.bottom + 1;
    }
    return {
      naturalRatio,
      ratio: box.width / box.height,
      height: box.height,
      bottom: box.bottom,
      unclipped,
    };
  });
  if (await image.getAttribute("data-partner")) {
    await expect(image).toHaveAttribute("data-side", "left");
    expect(layout.bottom).toBeCloseTo(page.viewportSize()!.height, 0);
    await expect(image).toHaveCSS("object-fit", "contain");
  } else {
    expect(Math.abs(layout.ratio / layout.naturalRatio - 1)).toBeLessThan(0.01);
    expect(layout.bottom).toBeLessThanOrEqual(
      (await dialogue.boundingBox())!.y + 1,
    );
  }
  expect(layout.unclipped).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    page.viewportSize()!.width,
  );
  return layout.height;
}

async function capture(page: Page, name: string) {
  const dir = process.env.BATCH3A_SCREENSHOTS;
  if (!dir || test.info().repeatEachIndex) return;
  await page.screenshot({
    path: `${dir}/${name}-${page.viewportSize()!.width}.jpg`,
    animations: "disabled",
  });
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test.describe(`3A character art ${viewport.width}×${viewport.height}`, () => {
    test.describe.configure({ timeout: 90_000 });
    test.use({ viewport, reducedMotion: "reduce" });
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        Math.random = () => 0.45;
      });
      await page.goto("/", { waitUntil: "commit" });
      await expect(page.getByRole("button", { name: "從頭開始" })).toBeVisible({
        timeout: 60_000,
      });
    });

    test("八位對象的告白立繪等高且維持比例", async ({ page }) => {
      let reference = 0;
      for (const partner of [
        "ling_haochen",
        ...partnerIds.filter((id) => id !== "ling_haochen"),
      ]) {
        const gender =
          partners[partner as keyof typeof partners].gender === "boy"
            ? "girl"
            : "boy";
        await page.evaluate(
          async ({ city, partner, gender, path }) => {
            const { playLoveTile } = await import(path);
            const dialog = document.createElement("dialog");
            dialog.className = "love-dialog";
            document.querySelector("#app")!.append(dialog);
            void playLoveTile(
              dialog,
              {
                ...city,
                gender,
                partner,
                dating: false,
                affection: 60,
                stats: { ...city.stats, charm: 999 },
              },
              { app: document.body, commit() {}, money: String },
            ).finally(() => dialog.remove());
          },
          { city, partner, gender, path: "/src/love-view.ts" },
        );
        const love = page.locator(".love-dialog[open]");
        await love.getByRole("button", { name: "約會", exact: true }).click();
        const image = love.locator(".love-partner-cutout");
        await expect(image).toHaveAttribute(
          "src",
          new RegExp(`/${partner}\\.webp`),
        );
        const height = await geometry(page, image, love.locator(".love-copy"));
        reference ||= height;
        expect(Math.abs(height / reference - 1)).toBeLessThan(0.02);
        await capture(page, `confession-${partner}`);
        await love.getByRole("button", { name: "確定", exact: true }).click();
        await expect(love).toHaveCount(0);
      }
    });

    for (const illustrated of [false, true]) {
      test(`八位伴侶的晨曦市立繪等高（${illustrated ? "含插圖" : "一般對話"}）`, async ({
        page,
      }) => {
        let reference = 0;
        for (const partner of [
          "ling_haochen",
          ...partnerIds.filter((id) => id !== "ling_haochen"),
        ]) {
          await page.evaluate(
            async ({ partner, fixtureScene, illustrated, path }) => {
              const { playScript } = await import(path);
              void playScript(document.querySelector("#app")!, fixtureScene, {
                partnerId: partner,
                partner: "小晴",
                illustration: illustrated
                  ? "/art/story/cg_world_map_1280.jpg"
                  : undefined,
              });
            },
            {
              partner,
              fixtureScene,
              illustrated,
              path: "/src/chenxi-tiles/script-player.ts",
            },
          );
          const script = page.locator(".chenxi-script[open]");
          const image = script.locator(
            ".chenxi-script-portrait[data-partner=true]",
          );
          await expect(image).toHaveAttribute(
            "src",
            new RegExp(`/${partner}\\.webp`),
          );
          const height = await geometry(
            page,
            image,
            script.locator(".chenxi-script-next"),
          );
          reference ||= height;
          expect(Math.abs(height / reference - 1)).toBeLessThan(0.02);
          if (illustrated) {
            const art = (await script
              .locator(".chenxi-script-illustration")
              .boundingBox())!;
            const box = (await image.boundingBox())!;
            expect(box.x + box.width).toBeLessThanOrEqual(art.x + 1);
          } else await capture(page, `city-partner-${partner}`);
          await script
            .getByRole("button", { name: "跳過", exact: true })
            .click();
          await expect(script).toHaveCount(0);
        }
      });
    }

    test("打工族劇情立繪使用專屬素材", async ({ page }) => {
      await page.evaluate(
        async ({ job, path }) => {
          const { playScript } = await import(path);
          void playScript(
            document.querySelector("#app")!,
            {
              id: "parttime-art",
              scene: "classroom",
              lines: [{ who: "主角", text: "今天輪到我值班。" }],
            },
            { job, branches: ["female"], name: "小晴" },
          );
        },
        { job: fallbackJob, path: "/src/chenxi-tiles/script-player.ts" },
      );
      const portrait = page.locator(
        ".chenxi-script[open] .chenxi-script-portrait",
      );
      await expect(portrait).toHaveAttribute(
        "src",
        /\/jobs\/parttime\/girl-stand\.webp/,
      );
      await expect(portrait).toBeInViewport({ ratio: 1 });
      await portrait.evaluate((node: HTMLImageElement) => node.decode());
      await capture(page, "parttime-stand");
    });
  });
}
