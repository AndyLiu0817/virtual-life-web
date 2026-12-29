import { expect, test, type Page } from "@playwright/test";
import { qualifiedBossFixture } from "../boss-fixtures";
import type { Save } from "../../src/game/saves";

const key = "virtual-life-web:v3:slot:0";

async function load(page: Page, save: Save) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(
    ({ key, save }) => {
      localStorage.setItem(key, JSON.stringify(save));
      Math.random = () => 0.5;
    },
    { key, save },
  );
  await page.goto("/?debug=chenxi", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "繼續遊戲" }).click();
  await page.locator("#use-0").click();
}

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
]) {
  test.describe(`魔王階段目標 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });
    test("第一階段顯示護盾目標，畫面可讀", async ({ page }, info) => {
      const save = qualifiedBossFixture(12, "qinglv");
      save.chenxi.introSeen = true;
      await load(page, save);
      await expect(page.locator("#roll")).toBeEnabled({ timeout: 15_000 });
      await page.locator("[aria-controls=hud-menu]:visible").first().click();
      await page.locator('[data-chenxi-debug="boss-start"]').click();
      const intro = page.locator(
        '.chenxi-script[data-scene="boss-intro"][open]',
      );
      if (await intro.count())
        await intro.getByRole("button", { name: "跳過", exact: true }).click();
      const opening = page.locator(
        '.chenxi-script[data-scene="boss-opening"][open]',
      );
      if (await opening.count())
        await opening
          .getByRole("button", { name: "跳過", exact: true })
          .click();
      const battle = page.locator(".hunter-battle[open]");
      await expect(battle).toBeVisible({ timeout: 15_000 });
      await expect(battle.locator('[data-objective="shield"]')).toContainText(
        "擊破護盾",
      );
      await expect(battle.locator('[data-objective="shield"]')).toContainText(
        "3 回合",
      );
      const fits = await battle.evaluate(
        (element) => element.scrollWidth <= element.clientWidth + 1,
      );
      expect(fits).toBe(true);
      await page.screenshot({
        path: info.outputPath(
          `boss-shield-${viewport.width}x${viewport.height}.png`,
        ),
      });
    });
  });
}
