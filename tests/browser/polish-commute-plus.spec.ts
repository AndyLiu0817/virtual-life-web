import { expect, test } from "@playwright/test";
import { bossFixture } from "../boss-fixtures";
import {
  jumpPolishTile,
  loadPolishSave,
  polishCapture,
  polishViewports,
} from "./polish-fixtures";

for (const viewport of polishViewports) {
  test(`打卡衝刺＋1 ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await loadPolishSave(
      page,
      { ...bossFixture(), gender: "boy" },
      { motion: true },
    );
    await jumpPolishTile(page, 13);
    const dialog = page.locator(".chenxi-commute");
    await expect(dialog).toBeVisible();
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 2_000));
    await dialog.getByRole("button", { name: "開始", exact: true }).click();
    await page.clock.runFor(3410);
    const road = dialog.locator(".commute-road");
    await expect(road.locator(".commute-sparkle-plus").first()).toBeVisible();
    await expect
      .poll(() =>
        road.evaluate((el) => {
          const rect = (selector: string) =>
            el.querySelector(selector)?.getBoundingClientRect();
          const runner = rect(".commute-token.player[data-art] img");
          const plus = rect(".commute-sparkle-plus:not([hidden])");
          if (!runner?.height || !plus?.height) return null;
          const bounds = el.getBoundingClientRect();
          const distance = Math.hypot(
            plus.x + plus.width / 2 - runner.x - runner.width / 2,
            plus.y + plus.height / 2 - runner.y - runner.height / 2,
          );
          return {
            nearRunner: distance <= runner.height * 1.5,
            onRoad:
              plus.left >= bounds.left &&
              plus.right <= bounds.right &&
              plus.top >= bounds.top &&
              plus.bottom <= bounds.bottom,
          };
        }),
      )
      .toEqual({ nearRunner: true, onRoad: true });
    await polishCapture(page, "16-commute-plus");
  });
}
