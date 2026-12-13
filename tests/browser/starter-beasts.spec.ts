import { expect, test } from "@playwright/test";
import type { BeastId } from "../../src/data/beasts";

const starters = ["shuoxin", "mingzhu", "qinglv"] as const;
type StarterWindow = Window & {
  selectedBeast?: BeastId;
  openStarterPicker: () => void;
};

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
  { width: 360, height: 780 },
]) {
  const portrait = viewport.height > viewport.width;
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: portrait });
    test("三張靈獸卡的立繪、點選與鍵盤操作", async ({ page }) => {
      await page.goto("/");
      await page.evaluate(async () => {
        const module = "/src/battle-view.ts";
        const { chooseBeast } = await import(module);
        const view = window as unknown as StarterWindow;
        view.openStarterPicker = () => {
          view.selectedBeast = undefined;
          void chooseBeast(document.body).then((value: BeastId) => {
            view.selectedBeast = value;
          });
        };
        view.openStarterPicker();
      });
      const dialog = page.getByRole("dialog", { name: "選擇你的靈獸" });
      const buttons = dialog.locator(".battle-starters button");
      await expect(buttons).toHaveCount(3);
      await expect(page.locator(".battle-icon")).toHaveCount(0);
      for (const [index, starter] of starters.entries()) {
        const button = buttons.nth(index);
        const image = button.locator("img");
        await expect(image).toHaveCount(1);
        await expect(image).toHaveAttribute(
          "src",
          new RegExp(`spirit_beast_0${index + 1}_${starter}`),
        );
        expect(
          await image.evaluate(async (img: HTMLImageElement) => {
            await img.decode();
            return img.naturalWidth;
          }),
        ).toBeGreaterThan(0);
        await expect(button).toBeInViewport({ ratio: 1 });
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const folder = process.env.STARTER_SCREENSHOTS;
      if (folder)
        await page.screenshot({
          path: `${folder}/starters-${viewport.width}x${viewport.height}.png`,
        });

      for (const [index, starter] of starters.entries()) {
        if (index)
          await page.evaluate(() =>
            (window as unknown as StarterWindow).openStarterPicker(),
          );
        await expect(buttons.first()).toBeFocused();
        if (index === 0) await buttons.first().click();
        else {
          for (let position = 1; position <= index; position++) {
            await page.keyboard.press("Tab");
            await expect(buttons.nth(position)).toBeFocused();
          }
          await expect(buttons.nth(index)).toHaveCSS("outline-width", "3px");
          await page.keyboard.press(index === 1 ? "Enter" : "Space");
        }
        await expect(dialog).toHaveCount(0);
        expect(
          await page.evaluate(
            () => (window as unknown as StarterWindow).selectedBeast,
          ),
        ).toBe(starter);
      }
    });
  });
}
