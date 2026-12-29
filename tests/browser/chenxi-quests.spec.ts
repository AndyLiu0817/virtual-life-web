import { expect, test, type Page } from "@playwright/test";
import { experiencedCity } from "./tutorial-fixtures";
import { createSave, type Save } from "../../src/game/saves";

const slot = "virtual-life-web:v3:slot:0";
const city = experiencedCity({
  ...createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
  stage: "graduated",
  education: "university",
  ending: "universityGraduate",
  cash: 90000,
});
const ready: Save = {
  ...city,
  chenxi: {
    ...city.chenxi,
    introSeen: true,
    story: { ...city.chenxi.story, shadowIntroSeen: true },
  },
};

async function load(page: Page, save: Save) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(
    ({ slot, save }) => {
      if (!localStorage.getItem(slot))
        localStorage.setItem(slot, JSON.stringify(save));
      Math.random = () => 0.8;
    },
    { slot, save },
  );
  await page.goto("/?debug=chenxi");
  await page.getByRole("button", { name: "繼續遊戲" }).click();
  await page.locator("#use-0").click();
  await expect(page.locator("#roll")).toBeEnabled();
}

async function openQuests(page: Page) {
  await page.locator("[aria-controls=hud-menu]:visible").first().click();
  await page.getByRole("button", { name: "委託", exact: true }).click();
}

for (const [name, viewport] of [
  ["desktop", { width: 1280, height: 720 }],
  ["phone", { width: 390, height: 844 }],
] as const) {
  test.describe(`委託與過關條件 ${name}`, () => {
    test.use({ viewport });

    test("看板可接委託、HUD 顯示期限與對手比拚條件", async ({ page }) => {
      await load(page, ready);
      await expect(page.locator(".chenxi-progress")).toContainText("資產");
      await expect(page.locator(".chenxi-progress")).toContainText("委託");
      await openQuests(page);
      const board = page.locator(".chenxi-quest-board[open]");
      await expect(board).toBeVisible();
      await expect(board).toContainText("父親線索・父親的腳步");
      await page.screenshot({
        path: `/opt/cursor/artifacts/quests-board-${name}.png`,
        animations: "disabled",
      });
      await board.locator('[data-accept="father-return"]').click();
      await board.getByRole("button", { name: "關閉" }).click();
      const offer = page.locator(
        '.chenxi-script[data-scene="father-quest-offer"]',
      );
      await expect(offer).toBeVisible();
      await expect(offer.locator('[data-side="left"]')).toBeVisible();
      await offer.getByRole("button", { name: "跳過", exact: true }).click();
      const notice = page.locator(".board-dialog[open]");
      if (await notice.count())
        await notice.getByRole("button", { name: "確定", exact: true }).click();
      await expect(page.locator(".chenxi-quests")).toContainText("父親的腳步");
      await expect(page.locator(".chenxi-quests")).toContainText("剩");
      await page.screenshot({
        path: `/opt/cursor/artifacts/quests-hud-${name}.png`,
        animations: "disabled",
      });
    });

    test("事件格結束後會打開委託看板", async ({ page }) => {
      await load(page, ready);
      await page.evaluate(() => {
        void (
          window as unknown as {
            __chenxiJump?: (tile: number) => Promise<void>;
          }
        ).__chenxiJump!(3);
      });
      const event = page.locator(".event-dialog[open]");
      await expect(event).toBeVisible({ timeout: 15000 });
      await event.getByRole("button", { name: "確定" }).click();
      const board = page.locator(".chenxi-quest-board[open]");
      await expect(board).toBeVisible({ timeout: 15000 });
      await board.getByRole("button", { name: "先不接" }).click();
      await expect(page.locator("#roll")).toBeEnabled();
    });
  });
}
