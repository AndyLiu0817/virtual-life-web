import { expect, test, type Page } from "@playwright/test";
import { chenxiStory } from "../../src/data/chenxi-story";
import { dreams } from "../../src/data/chenxi-story-script";
import { expandScript, scriptVars } from "../../src/game/chenxi-story";
import { jump, load, ready, script, skip } from "./chenxi-story-fixtures";
import { dismissQuestBoard } from "./polish-fixtures";
import { scriptBackground } from "./father-clue-fixtures";

const desktop = { width: 1280, height: 800 };
const phone = { width: 390, height: 844 };
const beforeAwakening = {
  ...ready,
  turn: 3,
  chenxi: {
    ...ready.chenxi,
    story: { ...ready.chenxi.story, awakened: false },
  },
};
const dreamRequest = (url: URL) =>
  /\/cg_dream[1-3]_[^/]+\.jpg$/.test(url.pathname) &&
  !url.searchParams.has("import");

async function expectDream(
  page: Page,
  id: string,
  gender: "male" | "female",
  portrait: boolean,
) {
  const dialog = script(page);
  await expect(dialog).toHaveAttribute("data-scene", id);
  await expect(dialog).toHaveAttribute("data-mood", "dream");
  await expect(dialog).toHaveAttribute("data-cg", "true");
  const dimensions = portrait ? [720, 1280] : [1280, 720];
  const suffix = portrait ? "portrait" : "1280";
  const filename = new RegExp(
    `/cg_${id}_${gender}_${suffix}(?:-[\\w-]+)?\\.jpg(?:\\?.*)?$`,
  );
  for (const image of [
    scriptBackground(dialog),
    dialog.locator(".chenxi-script-backdrop"),
  ]) {
    await expect(image).toHaveAttribute("src", filename);
    await expect
      .poll(() =>
        image.evaluate((img: HTMLImageElement) => [
          img.complete,
          img.naturalWidth,
          img.naturalHeight,
        ]),
      )
      .toEqual([true, ...dimensions]);
    await expect(image).toHaveCSS("object-fit", "cover");
    await expect(image).toHaveCSS("filter", "none");
    expect(await image.boundingBox()).toEqual(await dialog.boundingBox());
  }
  expect(
    await dialog
      .locator(".chenxi-script-art")
      .evaluate((art) => getComputedStyle(art, "::after").backdropFilter),
  ).toBe("none");
}

async function expectDialogue(page: Page) {
  const box = script(page).locator(".chenxi-script-next");
  await expect(box).toBeVisible();
  expect(
    await box.evaluate((button) => {
      const { top, right, bottom, left } = button.getBoundingClientRect();
      const copy = button.querySelector(".chenxi-script-text")!;
      const root = document.documentElement;
      const scene = button.closest("dialog")!.dataset.scene;
      // The portrait art has empty space below the figures. In landscape the
      // grandpa and child (dream2) occupy the opposite side from the child in
      // the rain scenes. Keep the box beside their silhouettes.
      const inArtworkMargin =
        innerHeight > innerWidth
          ? top >= innerHeight * 0.78
          : top >= innerHeight * 0.86 &&
            (scene === "dream2"
              ? right <= innerWidth * 0.48 + 1
              : left >= innerWidth * 0.42 - 1);
      return {
        fits:
          top >= 0 && left >= 0 && right <= innerWidth && bottom <= innerHeight,
        bottomAligned: innerHeight - bottom <= 32,
        noOverflow: [root, button, copy].every(
          (element) => element.scrollWidth <= element.clientWidth,
        ),
        inArtworkMargin,
      };
    }),
  ).toEqual({
    fits: true,
    bottomAligned: true,
    noOverflow: true,
    inArtworkMargin: true,
  });
}

for (const viewport of [desktop, phone, { width: 360, height: 780 }]) {
  const size = `${viewport.width}x${viewport.height}`;
  const portrait = viewport.height > viewport.width;
  test.describe(size, () => {
    test.use({ viewport, hasTouch: portrait, reducedMotion: "reduce" });

    for (const [gender, variant] of [
      ["boy", "male"],
      ["girl", "female"],
    ] as const) {
      test(`${variant} 的三段夢境依目前方向載入 CG`, async ({ page }) => {
        const preloads = new Set<string>();
        page.on("request", (request) => {
          const url = new URL(request.url());
          if (request.resourceType() === "image" && dreamRequest(url))
            preloads.add(url.pathname.split("/").at(-1)!);
        });
        const save = { ...beforeAwakening, gender };
        await load(page, save);
        await expect
          .poll(() => [...preloads].sort())
          .toEqual(
            dreams.map(
              ({ id }) =>
                `cg_${id}_${variant}_${portrait ? "portrait" : "1280"}.jpg`,
            ),
          );
        for (const [index, dream] of dreams.entries()) {
          await jump(page, chenxiStory.tiles[index]);
          await expectDream(page, dream.id, variant, portrait);
          await expectDialogue(page);
          const folder = process.env.DREAM_CG_SCREENSHOTS;
          if (folder)
            await page.screenshot({
              path: `${folder}/${dream.id}-${variant}-${size}.png`,
              animations: "disabled",
            });
          const next = script(page).locator(".chenxi-script-next");
          for (const line of expandScript(dream, scriptVars(save)).slice(1)) {
            await page.keyboard.press("Enter");
            await expect(next).toContainText(line.text);
            await expectDialogue(page);
          }
          await next.click();
          await expect(script(page)).toHaveCount(0);
          await dismissQuestBoard(page);
        }
      });
    }
  });
}

test("播放中來回轉向時，主圖與 backdrop 一起切換，對話停在同一句", async ({
  page,
}) => {
  await page.setViewportSize(desktop);
  await load(page, beforeAwakening);
  await jump(page, chenxiStory.tiles[0]);
  await expectDream(page, "dream1", "female", false);
  const copy = script(page).locator(".chenxi-script-text");
  const line = await copy.textContent();

  for (const [viewport, portrait] of [
    [phone, true],
    [desktop, false],
  ] as const) {
    await page.setViewportSize(viewport);
    await expectDream(page, "dream1", "female", portrait);
    await expect(copy).toHaveText(line!);
    await expectDialogue(page);
  }
  await skip(page);
});

test("夢境橫式 CG 404 時使用原背景，轉向可恢復直式 CG", async ({ page }) => {
  await page.setViewportSize(desktop);
  await page.route(
    (url) => dreamRequest(url) && url.pathname.endsWith("_1280.jpg"),
    (route) => route.fulfill({ status: 404 }),
  );
  await load(page, beforeAwakening);
  for (const [index, dream] of dreams.entries()) {
    await page.setViewportSize(desktop);
    await jump(page, chenxiStory.tiles[index]);
    const dialog = script(page);
    await expect(dialog).toHaveAttribute("data-scene", dream.id);
    await expect(dialog).not.toHaveAttribute("data-cg", "true");
    const fallback = dialog.locator(".event-background");
    await expect(fallback).toHaveAttribute(
      "src",
      new RegExp(`/event_${dream.scene}_final(?:-[\\w-]+)?\\.jpg(?:\\?.*)?$`),
    );
    await fallback.evaluate((img: HTMLImageElement) => img.decode());
    await expect(fallback).toHaveCSS("filter", "sepia(0.35) saturate(0.8)");
    await page.setViewportSize(phone);
    await expectDream(page, dream.id, "female", true);
    await page.setViewportSize(desktop);
    await expect(fallback).toBeVisible();
    await fallback.evaluate((img: HTMLImageElement) => img.decode());
    await skip(page);
  }
});

test("直接移除對話框後會清除方向監聽並結束播放", async ({ page }) => {
  await page.setViewportSize(desktop);
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = (query) => {
      const media = original(query);
      if (query === "(orientation: portrait)") {
        for (const method of [
          "addEventListener",
          "removeEventListener",
        ] as const) {
          const target: EventTarget = media;
          const listener = target[method].bind(target);
          target[method] = (type, callback, options) => {
            listener(type, callback, options);
            if (type === "change")
              document.documentElement.dataset.orientationListener = method;
          };
        }
      }
      return media;
    };
  });
  await load(page, beforeAwakening);
  await jump(page, chenxiStory.tiles[0]);
  await expectDream(page, "dream1", "female", false);
  const root = page.locator("html");
  await expect(root).toHaveAttribute(
    "data-orientation-listener",
    "addEventListener",
  );
  await script(page).evaluate((dialog) => dialog.remove());
  await expect(root).toHaveAttribute(
    "data-orientation-listener",
    "removeEventListener",
  );
  await dismissQuestBoard(page);
  await expect(page.locator("#roll")).toBeEnabled();
});
