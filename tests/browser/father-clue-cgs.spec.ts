import { expect, test, type Page } from "@playwright/test";
import { chenxiStory } from "../../src/data/chenxi-story";
import { enterChenxi } from "../../src/game/chenxi";
import { createSave, type Save } from "../../src/game/saves";
import {
  clueCgRequests,
  expectFatherClueCg,
  scriptBackground,
} from "./father-clue-fixtures";

const slot = "virtual-life-web:v3:slot:0";
const city = enterChenxi({
  ...createSave({
    name: "林小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
  stage: "graduated",
  education: "university",
  ending: "universityGraduate",
  cash: 100000,
  stats: { fitness: 950, morality: 10, intellect: 500, charm: 10 },
});
const ready: Save = {
  ...city,
  turn: 14,
  chenxi: {
    ...city.chenxi,
    introSeen: true,
    beast: { id: "b1", species: "shuoxin", level: 30, xp: 0 },
    story: {
      ...city.chenxi.story,
      shadowIntroSeen: true,
      awakened: true,
      gangChoice: "refuse",
    },
  },
};
const clues = [
  { id: "clue1", background: "library", portrait: "caibo", line: 1 },
  { id: "clue2", background: "riverside", portrait: "ayuan", line: 2 },
  { id: "clue3", background: "arcade_rain", portrait: "laolin", line: 13 },
] as const;
const variants = [
  ["boy", "male"],
  ["girl", "female"],
] as const;
const portraitPosition = ["38% 50%", "69% 50%", "35% 50%"];
const landscapePosition = ["50% 50%", "90% 50%", "35% 50%"];

const script = (page: Page) => page.locator(".chenxi-script[open]");
const next = (page: Page) => script(page).locator(".chenxi-script-next");
const skip = (page: Page) =>
  script(page).getByRole("button", { name: "跳過", exact: true }).click();

async function load(page: Page, save: Save) {
  if (page.url() === "about:blank") {
    await page.addInitScript(
      ({ slot, save }) => {
        if (!localStorage.getItem(slot))
          localStorage.setItem(slot, JSON.stringify(save));
        Math.random = () => 0;
      },
      { slot, save },
    );
    await page.goto("/?debug=chenxi");
  } else {
    await page.evaluate(
      ({ slot, save }) => localStorage.setItem(slot, JSON.stringify(save)),
      { slot, save },
    );
    await page.reload();
  }
  await page.getByRole("button", { name: "繼續遊戲", exact: true }).click();
  await page.locator("#use-0").click();
  await expect(page.locator("#roll")).toBeEnabled();
}

async function jump(page: Page, tile: number) {
  await expect(page.locator("#roll")).toBeEnabled();
  await page.evaluate((tile) => {
    const debug = window as unknown as {
      __chenxiJump(tile: number): Promise<void>;
    };
    void debug.__chenxiJump(tile);
  }, tile);
}

async function showScene(page: Page, id: string, text?: string) {
  await expect(script(page)).toHaveAttribute("data-scene", id);
  if (text) await expect(script(page)).toContainText(text);
}

async function advance(page: Page, lines: number) {
  for (let i = 0; i < lines; i++) await next(page).click();
}

function saved(page: Page): Promise<Save> {
  return page.evaluate((slot) => JSON.parse(localStorage.getItem(slot)!), slot);
}

async function expectProgress(page: Page, count: number) {
  await expect.poll(async () => (await saved(page)).chenxi.clues).toBe(count);
}

async function expectBackdrop(page: Page, background: string) {
  const dialog = script(page);
  await expect(dialog).not.toHaveAttribute("data-cg", "true");
  const image = dialog.locator(".event-background");
  await expect(image).toHaveAttribute(
    "src",
    new RegExp(`/event_${background}_final(?:-[\\w-]+)?\\.jpg$`),
  );
  await image.evaluate((img: HTMLImageElement) => img.decode());
  await expect(image).toHaveCSS("object-position", "50% 40%");
}

async function expectPortrait(page: Page, id: string) {
  const image = script(page).locator(".chenxi-script-portrait:visible");
  await expect(image).toHaveAttribute("src", new RegExp(`/${id}\\.webp$`));
  await image.evaluate((img: HTMLImageElement) => img.decode());
  await expect(image).toHaveCSS("object-fit", "contain");
  return image;
}

async function finishVisit(page: Page) {
  await showScene(page, "visit");
  await expectBackdrop(page, "library");
  await advance(page, 1);
  await expectPortrait(page, "laolin");
  await skip(page);
}

async function winDuel(page: Page) {
  await page.evaluate(() => {
    const debug = window as unknown as {
      __chenxiMainline: { meet(): Promise<void> };
    };
    void debug.__chenxiMainline.meet();
  });
  await showScene(page, "duel-reveal");
  await skip(page);
  await page.getByRole("button", { name: "自動戰鬥", exact: true }).click();
  const result = page.locator(".battle-result");
  await expect(result.locator(".battle-outcome")).toHaveText("戰鬥勝利", {
    timeout: 12000,
  });
  await result.getByRole("button", { name: "確定" }).click();
  await showScene(page, "duel-win");
  await skip(page);
  await showScene(page, "duel-clue", "一張摺過的紙");
  await expectBackdrop(page, "arcade_rain");
  await skip(page);
}

async function expectFraming(page: Page, position: string) {
  const dialog = script(page);
  const image = scriptBackground(dialog);
  await expect(image).toHaveCSS("object-position", position);
  await expect(dialog.locator(".chenxi-script-backdrop")).toHaveCSS(
    "object-position",
    position,
  );
  await expect(image).toHaveCSS("object-fit", "cover");
  expect(await image.boundingBox()).toEqual(await dialog.boundingBox());
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}

async function capture(page: Page, name: string, size: string) {
  const folder = process.env.FATHER_CLUE_SCREENSHOTS;
  if (folder)
    await page.screenshot({
      path: `${folder}/${name}-${size}.png`,
      animations: "disabled",
    });
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 360, height: 780 },
  { width: 1280, height: 800 },
]) {
  const size = `${viewport.width}x${viewport.height}`;
  const portrait = viewport.width < viewport.height;
  const positions = portrait ? portraitPosition : landscapePosition;
  test.describe(size, () => {
    test.use({ viewport, hasTouch: portrait, reducedMotion: "reduce" });

    for (const [gender, variant] of variants) {
      test(`劇情格：${variant} 三張 CG、取景與性別預載`, async ({ page }) => {
        const requests = new Set<string>();
        page.on("request", (request) => {
          if (request.resourceType() !== "image") return;
          const filename = new URL(request.url()).pathname.split("/").pop()!;
          if (/^cg_father_clue.*\.jpg$/.test(filename)) requests.add(filename);
        });
        await load(page, { ...ready, gender });
        await expect
          .poll(() => [...requests].sort())
          .toEqual(
            clues.map(({ id }) => `cg_father_${id}_${variant}_1280.jpg`),
          );
        for (const [index, { id, line }] of clues.entries()) {
          await jump(page, chenxiStory.tiles[index]);
          await expectFatherClueCg(script(page), id, variant);
          if (index < 2) {
            await advance(page, line);
            await expectFatherClueCg(script(page), id, variant);
          }
          await expectFraming(page, positions[index]);
          await capture(page, `${id}-${variant}`, size);
          await skip(page);
          if (index === 0) await finishVisit(page);
          await expectProgress(page, index + 1);
        }
        expect([...requests].sort()).toEqual(
          clues.map(({ id }) => `cg_father_${id}_${variant}_1280.jpg`),
        );
      });

      test(`影決鬥：${variant} 三種線索進度`, async ({ page }) => {
        for (const [index, { id }] of clues.entries()) {
          await load(page, {
            ...ready,
            gender,
            chenxi: { ...ready.chenxi, clues: index },
          });
          await winDuel(page);
          await expectFatherClueCg(script(page), id, variant);
          await skip(page);
          if (index === 0) await finishVisit(page);
          await expectProgress(page, index + 1);
          expect((await saved(page)).chenxi.shadow.wins).toBe(1);
        }
      });
    }

    test("CG 404：三個場景恢復原背景、立繪與進度", async ({ page }) => {
      const errors: Error[] = [];
      page.on("pageerror", (error) => errors.push(error));
      await page.route(clueCgRequests, (route) =>
        route.fulfill({ status: 404 }),
      );
      await load(page, ready);
      for (const [index, clue] of clues.entries()) {
        await jump(page, chenxiStory.tiles[index]);
        await showScene(page, clue.id);
        await expectBackdrop(page, clue.background);
        await advance(page, clue.line);
        const image = await expectPortrait(page, clue.portrait);
        await expect(
          script(page).locator(".chenxi-script-text"),
        ).not.toBeEmpty();
        if (index === 1) {
          const bounds = (await image.boundingBox())!;
          const dialogue = (await next(page).boundingBox())!;
          expect(bounds.x).toBeGreaterThanOrEqual(0);
          expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);
          expect(bounds.y).toBeGreaterThanOrEqual(0);
          expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height);
          expect(bounds.y + bounds.height / 2).toBeLessThan(dialogue.y);
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          ).toBe(true);
        }
        if (index < 2) await capture(page, `${clue.id}-fallback`, size);
        await page.keyboard.press("Enter");
        await expect(
          script(page).locator(".chenxi-script-text"),
        ).not.toBeEmpty();
        await skip(page);
        if (index === 0) await finishVisit(page);
        await expectProgress(page, index + 1);
      }
      expect(errors).toEqual([]);
    });
  });
}

test.describe("載入與動畫", () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });

  for (const slow of [false, true]) {
    test(slow ? "逾時後維持退路" : "800 ms 內解碼使用 CG", async ({ page }) => {
      const clueRequest = (url: URL) =>
        clueCgRequests(url) &&
        /cg_father_clue1_female_1280(?:-[\w-]+)?\.jpg$/.test(url.pathname);
      let release!: () => void;
      const hold = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route(clueRequest, async (route) => {
        await hold;
        await route.continue();
      });
      const requested = page.waitForRequest((request) =>
        clueRequest(new URL(request.url())),
      );
      await load(page, ready);
      await requested;
      await jump(page, chenxiStory.tiles[0]);
      if (slow) {
        await showScene(page, "clue1");
        await expectBackdrop(page, "library");
        const response = page.waitForResponse((response) =>
          clueRequest(new URL(response.url())),
        );
        release();
        expect((await response).ok()).toBe(true);
        await advance(page, 1);
        await expectPortrait(page, "caibo");
        await expectBackdrop(page, "library");
      } else {
        await new Promise((resolve) => setTimeout(resolve, 120));
        release();
        await expectFatherClueCg(script(page), "clue1", "female");
      }
      await skip(page);
      await finishVisit(page);
      await expectProgress(page, 1);
    });
  }

  test("播放中的 CG 發生錯誤時，同一句恢復立繪", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await load(page, { ...ready, chenxi: { ...ready.chenxi, clues: 1 } });
    await jump(page, chenxiStory.tiles[1]);
    await expectFatherClueCg(script(page), "clue2", "female");
    await advance(page, 2);
    await expect(script(page)).toContainText("你是明誠的孩子");
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await scriptBackground(script(page)).dispatchEvent("error");
    await expectBackdrop(page, "riverside");
    await expectPortrait(page, "ayuan");
    await expect(script(page)).toContainText("你是明誠的孩子");
    await page.keyboard.press("Space");
    await expect(script(page)).toContainText("進來坐");
    await skip(page);
    await expectProgress(page, 2);
    expect(errors).toEqual([]);
  });

  test("夢境維持原取景，無性別分支時線索使用原背景", async ({ page }) => {
    await load(page, {
      ...ready,
      chenxi: {
        ...ready.chenxi,
        story: { ...ready.chenxi.story, awakened: false },
      },
    });
    await jump(page, chenxiStory.tiles[0]);
    await showScene(page, "dream1");
    await expectBackdrop(page, "gate_dusk");
    await skip(page);
    await expect(page.locator("#roll")).toBeEnabled();
    await page.evaluate(async () => {
      const playerModule = "/src/chenxi-tiles/script-player.ts";
      const storyModule = "/src/data/chenxi-story-script.ts";
      const { playScript } = await import(playerModule);
      const { clues } = await import(storyModule);
      void playScript(document.querySelector("#app")!, clues[0], {});
    });
    await showScene(page, "clue1");
    await expectBackdrop(page, "library");
    await advance(page, 1);
    await expectPortrait(page, "caibo");
    await skip(page);
  });

  test("直式依場次橫移，點擊、鍵盤與跳過可用", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await load(page, ready);
    for (const [index, { id }] of clues.entries()) {
      await jump(page, chenxiStory.tiles[index]);
      await expectFatherClueCg(script(page), id, "female");
      const image = scriptBackground(script(page));
      await expect(image).toHaveCSS(
        "animation-name",
        index < 2 ? "clue-pan" : "none",
      );
      if (index < 2) {
        await expect(image).toHaveCSS("animation-iteration-count", "1");
        await expect(image).toHaveCSS("animation-fill-mode", "forwards");
        await expect(image).toHaveCSS(
          "animation-duration",
          index ? "8s" : "4s",
        );
        await page.keyboard.press("Enter");
        await next(page).click();
        await expect(image).toHaveCSS(
          "object-position",
          portraitPosition[index],
          {
            timeout: 10000,
          },
        );
      }
      await skip(page);
      if (index === 0) await finishVisit(page);
      await expectProgress(page, index + 1);
    }
  });
});
