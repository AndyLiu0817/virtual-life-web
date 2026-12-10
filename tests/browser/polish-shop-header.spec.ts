import { expect, test } from "@playwright/test";
import { bossFixture } from "../boss-fixtures";
import {
  jumpPolishTile,
  loadPolishSave,
  noHorizontalOverflow,
  polishCapture,
  polishViewports,
} from "./polish-fixtures";

for (const viewport of polishViewports) {
  test(`道具店標題列 ${viewport.width}×${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await loadPolishSave(page, bossFixture());
    await jumpPolishTile(page, 15);
    const shop = page.getByRole("dialog", { name: "晨曦道具店" });
    const header = shop.locator(".chenxi-a-header");
    await expect
      .poll(() =>
        header
          .locator(".chenxi-shop-clerk")
          .evaluate((img: HTMLImageElement) => img.naturalWidth),
      )
      .toBeGreaterThan(0);
    for (const [mode, toggle] of [
      ["buy", "賣出"],
      ["sell", "回到商品"],
    ]) {
      const button = header.getByRole("button", { name: toggle, exact: true });
      await expect(button).toBeVisible();
      await polishCapture(page, `15-shop-${mode}`);
      const geometry = await header.evaluate((element) => {
        const [heading, actions, clerk] = [
          ".chenxi-shop-heading",
          ".chenxi-a-buttons",
          ".chenxi-shop-clerk",
        ].map((selector) =>
          element.querySelector(selector)!.getBoundingClientRect(),
        );
        const style = getComputedStyle(element);
        return {
          centerGap: Math.abs(
            heading.top + heading.height / 2 - actions.top - actions.height / 2,
          ),
          height: element.getBoundingClientRect().height,
          maxHeight:
            clerk.height +
            parseFloat(style.paddingTop) +
            parseFloat(style.paddingBottom) +
            2,
          minButtonSize: Math.min(
            ...Array.from(element.querySelectorAll("button"), (button) =>
              Math.min(button.offsetWidth, button.offsetHeight),
            ),
          ),
        };
      });
      expect(geometry.centerGap).toBeLessThanOrEqual(geometry.height / 2);
      expect(geometry.height).toBeLessThanOrEqual(geometry.maxHeight);
      expect(geometry.minButtonSize).toBeGreaterThanOrEqual(44);
      await noHorizontalOverflow(shop);
      if (mode === "buy") await button.click();
    }
  });
}
