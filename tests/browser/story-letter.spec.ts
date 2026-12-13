import { expect, test } from "@playwright/test";
import { chenxiStory } from "../../src/data/chenxi-story";
import {
  jump,
  load,
  openFatherLetter,
  ready,
  script,
  skip,
} from "./chenxi-story-fixtures";

const paragraphs = [
  "如果你看到這封信，代表我沒能親自回來。",
  "鑰匙對上了，就表示你已經長大了。",
  "那些明信片，是我預先寫好的。不要怪阿公。",
  "不要來找我。聽阿公的話，好好過日子。",
  "你若過得平安，我就夠了。對不起。",
];

const landscape = { width: 1280, height: 720 };
const phone = { width: 390, height: 844 };
for (const viewport of [landscape, phone, { width: 360, height: 780 }]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({
      viewport,
      hasTouch: viewport.height > viewport.width,
      reducedMotion: "reduce",
    });

    for (const input of ["click", "Enter", "Space"] as const) {
      test(`${input} 一次讀完整封信，回到下一句`, async ({ page }) => {
        await load(page, ready);
        await jump(page, chenxiStory.tiles[0]);
        const sheet = await openFatherLetter(page, ready);
        const dialog = script(page);
        const next = dialog.locator(".chenxi-script-next");
        await expect(dialog).toHaveAttribute("data-letter", "open");
        await expect(sheet).toBeVisible();
        await expect(sheet).toBeFocused();
        await expect(sheet.locator("p")).toHaveText([
          ...paragraphs,
          "——爸爸",
          "點一下繼續 ▼",
        ]);
        await expect(sheet.locator(".chenxi-script-letter-sign")).toHaveText(
          "——爸爸",
        );
        await expect(sheet).toHaveCSS("animation-name", "none");
        await expect(next).toBeHidden();
        await expect(
          dialog.locator(
            ".chenxi-script-portrait:visible, .chenxi-script-hunter-stand:visible",
          ),
        ).toHaveCount(0);
        await expect(sheet).toBeInViewport({ ratio: 1 });
        expect(
          await sheet.evaluate(
            (el) =>
              el.scrollHeight <= el.clientHeight &&
              el.scrollWidth <= el.clientWidth,
          ),
        ).toBe(true);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        expect(
          (await dialog.getByRole("button", { name: "跳過" }).boundingBox())!
            .height,
        ).toBeGreaterThanOrEqual(44);
        await page.keyboard.press("Escape");
        await expect(sheet).toBeVisible();

        const directory = process.env.LETTER_SCREENSHOTS;
        if (input === "click" && directory) {
          await page.screenshot({
            path: `${directory}/father-letter-${viewport.width}x${viewport.height}.png`,
            animations: "disabled",
          });
        }
        if (input === "click") await sheet.click();
        else await page.keyboard.press(input);
        await expect(sheet).toHaveCount(0);
        await expect(next).toBeFocused();
        await expect(dialog.locator(".chenxi-script-text")).toHaveText(
          "他……早就知道自己可能回不來。",
        );
        await next.dispatchEvent("keydown", { key: "Enter", repeat: true });
        await expect(dialog.locator(".chenxi-script-text")).toHaveText(
          "他……早就知道自己可能回不來。",
        );
      });
    }
  });
}

test.describe("信紙播放期間", () => {
  test.use({ viewport: phone, hasTouch: true });

  test("轉向保留同一封信和動畫狀態，跳過仍結束該場", async ({ page }) => {
    await load(page, ready);
    await jump(page, chenxiStory.tiles[0]);
    const sheet = await openFatherLetter(page, ready);
    await expect(sheet).toHaveCSS("animation-name", "chenxi-letter-open");
    const element = await sheet.elementHandle();
    expect(element).not.toBeNull();
    await sheet.evaluate(async (el) => {
      await Promise.all(
        el.getAnimations().map((animation) => animation.finished),
      );
    });
    for (const viewport of [landscape, phone]) {
      await page.setViewportSize(viewport);
      await expect(sheet).toBeFocused();
      await expect(sheet).toBeInViewport({ ratio: 1 });
      expect(
        await element!.evaluate(
          (el) =>
            el.isConnected &&
            !el
              .getAnimations()
              .some(({ playState }) => playState === "running"),
        ),
      ).toBe(true);
    }
    await skip(page);
    await expect(sheet).toHaveCount(0);
    await expect(script(page)).toHaveAttribute("data-scene", "visit");
  });
});
