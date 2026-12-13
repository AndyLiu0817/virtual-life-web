import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  clues,
  dreams,
  familyBranches,
  familyIntro,
  wedding,
  type Scene,
} from "../../src/data/chenxi-story-script";
import { bossScene } from "../../src/data/boss-script";
import { createSave, type Save } from "../../src/game/saves";
import type { ScriptVars } from "../../src/game/chenxi-story";
import { openFatherLetter } from "./chenxi-story-fixtures";
import { expectFatherClueCg, scriptBackground } from "./father-clue-fixtures";

const viewports = [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
  { width: 360, height: 780 },
  { width: 1280, height: 800 },
];
const dialog = (page: Page) => page.locator(".chenxi-script[open]");
const cast = (page: Page) => dialog(page).locator(".chenxi-script-portrait");
const copy = (page: Page) => dialog(page).locator(".chenxi-script-text");
const speaker = (page: Page) => dialog(page).locator(".chenxi-script-speaker");
const next = (page: Page) =>
  dialog(page).locator(".chenxi-script-next").press("Enter");
const close = async (page: Page) => {
  await dialog(page).getByRole("button", { name: "跳過" }).click();
  await expect(dialog(page)).toHaveCount(0);
};

const saveFixture = createSave({
  name: "晨曦",
  gender: "boy",
  birthday: { month: 5, day: 13 },
  bloodType: "A",
});

async function play(
  page: Page,
  scene: Scene,
  gender: Save["gender"] = "boy",
  job = "社會新鮮人",
  art?: Pick<ScriptVars, "background" | "illustration">,
) {
  // Exercise the real player and save-to-script conversion in the browser.
  await page.evaluate(
    async ({ scene, save, art, playerPath, varsPath }) => {
      const { playScript } = (await import(
        playerPath
      )) as typeof import("../../src/chenxi-tiles/script-player");
      const { scriptVars } = (await import(
        varsPath
      )) as typeof import("../../src/game/chenxi-story");
      void playScript(document.querySelector<HTMLElement>("#app")!, scene, {
        ...scriptVars(save),
        ...art,
      });
    },
    {
      scene,
      save: {
        ...saveFixture,
        gender,
        spouse: "lin_xiaoqing",
        chenxi: { ...saveFixture.chenxi, job },
      },
      art,
      playerPath: "/src/chenxi-tiles/script-player.ts",
      varsPath: "/src/game/chenxi-story.ts",
    },
  );
  await expect(dialog(page)).toHaveAttribute("data-scene", scene.id);
}

async function screenshot(page: Page, name: string) {
  const dir = process.env.STORY_CAST_SCREENSHOTS;
  if (!dir || test.info().repeatEachIndex) return;
  const { width, height } = page.viewportSize()!;
  await page.screenshot({
    path: `${dir}/${width}x${height}-${name}.jpg`,
    type: "jpeg",
    quality: 87,
    animations: "disabled",
  });
}

async function expectPortrait(image: Locator, src: RegExp, headBottom: number) {
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute("src", src);
  await expect(image).toHaveCSS("opacity", "1");
  const geometry = await image.evaluate(
    async (img: HTMLImageElement, headBottom) => {
      await img.decode();
      const box = img.getBoundingClientRect();
      const stage = img.closest("dialog")!.getBoundingClientRect();
      // object-fit: contain and object-position: right bottom
      const scale = Math.min(
        box.width / img.naturalWidth,
        box.height / img.naturalHeight,
      );
      const width = img.naturalWidth * scale;
      const height = img.naturalHeight * scale;
      const top = box.bottom - height;
      const headY = top + height * headBottom;
      const caption = img
        .closest("dialog")!
        .querySelector(".chenxi-script-next")!;
      return {
        artworkFits:
          box.right - width >= stage.left &&
          box.right <= stage.right &&
          top >= stage.top &&
          box.bottom <= stage.bottom,
        headAboveCaption: headY <= caption.getBoundingClientRect().top,
      };
    },
    headBottom,
  );
  expect(geometry).toEqual({ artworkFits: true, headAboveCaption: true });
}

async function expectSeparateIllustration(page: Page) {
  const overlaps = await dialog(page).evaluate(async (stage) => {
    const canvas = document.createElement("canvas");
    canvas.width = stage.clientWidth;
    canvas.height = stage.clientHeight;
    const context = canvas.getContext("2d")!;

    async function alpha(selector: string, align: number) {
      const image = stage.querySelector<HTMLImageElement>(selector)!;
      await image.decode();
      const box = image.getBoundingClientRect();
      const scale = Math.min(
        box.width / image.naturalWidth,
        box.height / image.naturalHeight,
      );
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(
        image,
        box.left + (box.width - width) * align,
        box.top + (box.height - height) * align,
        width,
        height,
      );
      return context.getImageData(0, 0, canvas.width, canvas.height).data;
    }

    const left = await alpha(".chenxi-script-illustration", 0.5);
    const right = await alpha(".chenxi-script-portrait", 1);
    return left.some(
      (value, index) => index % 4 === 3 && value >= 128 && right[index] >= 128,
    );
  });
  expect(overlaps).toBe(false);
}

for (const viewport of viewports) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, reducedMotion: "reduce" });
    test.describe.configure({ timeout: 60_000 });

    test.beforeEach(async ({ page }) => {
      const fixture = "/__story-cast-test";
      await page.route(
        (url) => url.pathname === fixture,
        (route) =>
          route.fulfill({
            contentType: "text/html",
            body: `<!doctype html><html lang="zh-Hant-TW">
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
              <link rel="stylesheet" href="/src/style.css">
              <main id="app"></main>
            </html>`,
          }),
        { times: 1 },
      );
      await page.goto(fixture);
    });

    test("開場、職業與伴侶立繪，旁白保留角色，阿公依台詞入場", async ({
      page,
    }) => {
      await play(page, familyIntro);
      await expect(speaker(page)).toBeHidden();
      await expectPortrait(cast(page), /\/hero-boy\.webp$/, 0.23);
      await screenshot(page, "opening-narration");

      const partner = /\/lin_xiaoqing\.webp$/;
      await next(page);
      await expect(speaker(page)).toHaveText("林小晴");
      await expectPortrait(cast(page), partner, 0.23);
      await screenshot(page, "partner");
      const partnerSrc = await cast(page).getAttribute("src");
      await next(page);
      await next(page);
      await expect(copy(page)).toHaveText("外套內袋裡，那把小鑰匙抵著你。");
      await expect(speaker(page)).toBeHidden();
      await expectPortrait(cast(page), partner, 0.23);
      await expect(cast(page)).toHaveAttribute("src", partnerSrc!);
      await screenshot(page, "retained-partner");
      await close(page);

      // Conservative face bounds, measured from the top of each source image.
      for (const [gender, job, file, headBottom, shot] of [
        ["boy", "社會新鮮人", /\/hero-boy\.webp$/, 0.23, "freshman"],
        [
          "girl",
          "助理",
          /\/art\/jobs\/assistant\/girl-stand\.webp(?:\?no-inline)?$/,
          0.23,
          "assistant",
        ],
        [
          "boy",
          "靈尊",
          /\/art\/jobs\/lingzun\/boy-stand\.webp(?:\?no-inline)?$/,
          0.28,
          "lingzun",
        ],
        [
          "girl",
          "靈尊",
          /\/art\/jobs\/lingzun\/girl-stand\.webp(?:\?no-inline)?$/,
          0.28,
          "lingzun",
        ],
      ] as const) {
        await play(page, familyBranches.told, gender, job);
        await expect(speaker(page)).toHaveText("晨曦");
        await expectPortrait(cast(page), file, headBottom);
        await screenshot(page, `hero-${shot}-${gender}`);
        await next(page);
        await expect(copy(page)).toContainText("阿公把我帶大");
        await expectPortrait(cast(page), file, headBottom);
        await close(page);
      }

      const grandpa = /\/grandpa_uni\.webp$/;
      await play(page, bossScene("ordinary", "ordinaryGrandpa"));
      await expect(copy(page)).toContainText("你後來常回家。阿公");
      await expectPortrait(cast(page), grandpa, 0.39);
      await screenshot(page, "grandpa");
      await next(page);
      await expectPortrait(cast(page), grandpa, 0.39);
      await close(page);

      await play(page, familyIntro, "girl");
      await expectPortrait(cast(page), /\/hero-girl\.webp$/, 0.23);
      await close(page);

      const illustration = "/art/beasts/spirit_beast_11_xishu.png";
      await play(page, bossScene("capture", "capture"), "girl", "靈尊", {
        illustration,
      });
      await expectSeparateIllustration(page);
      for (let line = 0; line < 3; line++) await next(page);
      await expect(speaker(page)).toHaveText("晨曦");
      await expectPortrait(
        cast(page),
        /\/lingzun\/girl-stand\.webp(?:\?no-inline)?$/,
        0.28,
      );
      await expectSeparateIllustration(page);
      await screenshot(page, "xishu-and-hero");
      await next(page);
      await expect(cast(page)).toHaveAttribute(
        "src",
        /\/npc-art\/caibo\.webp$/,
      );
      await expectSeparateIllustration(page);
      await close(page);

      await page.route("**/love-art/lin_xiaoqing.webp", (route) =>
        route.fulfill({ status: 404 }),
      );
      await play(page, familyIntro);
      await next(page);
      await expect(speaker(page)).toHaveText("林小晴");
      await expect(cast(page)).toHaveCount(0);
      await next(page);
      await next(page);
      await expectPortrait(cast(page), /\/hero-boy\.webp$/, 0.23);
      await close(page);
    });

    test("線索、夢境 CG、婚禮與線索圖失效後的立繪", async ({ page }) => {
      for (const [index, scene] of clues.entries()) {
        await play(page, scene, "girl");
        await expectFatherClueCg(
          dialog(page),
          scene.id,
          "female",
          viewport.height > viewport.width,
        );
        // The first two clues reach NPC dialogue, the third reaches the hero.
        for (let line = 0; line < [1, 2, 6][index]; line++) await next(page);
        await expect(speaker(page)).toHaveText(
          ["蔡伯", "阿源伯", "晨曦"][index],
        );
        await expectFatherClueCg(
          dialog(page),
          scene.id,
          "female",
          viewport.height > viewport.width,
        );
        await screenshot(page, scene.id);
        if (index === 0) {
          if (viewport.height > viewport.width) {
            await page.route(
              (url) =>
                url.pathname.endsWith("cg_father_clue1_female_1280.jpg") &&
                !url.searchParams.has("import"),
              (route) => route.fulfill({ status: 404 }),
            );
          }
          await scriptBackground(dialog(page)).dispatchEvent("error");
          await expect(dialog(page)).not.toHaveAttribute("data-cg", "true");
          await expect(cast(page)).toBeVisible();
          await expect(cast(page)).toHaveAttribute(
            "src",
            /\/npc-art\/caibo\.webp$/,
          );
          await cast(page).evaluate((img: HTMLImageElement) => img.decode());
          const letter = await openFatherLetter(
            page,
            { ...saveFixture, gender: "girl" },
            1,
          );
          await expect(letter).toBeVisible();
          await expect(cast(page)).toBeHidden();
          await letter.click();
          await expect(copy(page)).toHaveText("他……早就知道自己可能回不來。");
          await expect(cast(page)).toBeVisible();
        }
        await close(page);
      }

      for (const scene of dreams) {
        await play(page, scene);
        if ((await dialog(page).getAttribute("data-cg")) === "true") {
          await expect(cast(page)).toBeHidden();
          await scriptBackground(dialog(page)).evaluate(
            (img: HTMLImageElement) => img.decode(),
          );
          await next(page);
          await expect(cast(page)).toBeHidden();
        } else {
          await expectPortrait(cast(page), /\/hero-boy\.webp$/, 0.23);
          await next(page);
          const isGrandpa = scene.id === "dream2";
          await expectPortrait(
            cast(page),
            isGrandpa ? /\/grandpa_uni\.webp$/ : /\/hero-boy\.webp$/,
            isGrandpa ? 0.39 : 0.23,
          );
        }
        await screenshot(page, scene.id);
        await close(page);
      }

      await play(page, wedding, "boy", "靈尊", {
        background: "/art/cg_wedding_lin_xiaoqing_final.jpg",
      });
      await expect(dialog(page)).not.toHaveAttribute("data-cg", "true");
      await expect(cast(page)).toBeHidden();
      await scriptBackground(dialog(page)).evaluate((img: HTMLImageElement) =>
        img.decode(),
      );
      await next(page);
      await next(page);
      await expect(speaker(page)).toHaveText("林小晴");
      await expect(cast(page)).toBeHidden();
      await screenshot(page, "wedding");
      await close(page);
    });
  });
}
