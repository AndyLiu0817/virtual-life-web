import { expect, test, type Page } from "@playwright/test";
import { withOutcome, defeatBoss } from "../../src/game/boss-flow";
import { qualifiedBossFixture } from "../boss-fixtures";
import { experiencedCity } from "./tutorial-fixtures";
import { createSave, type Save } from "../../src/game/saves";
import { cityMinigameNames } from "../../src/data/chenxi-city-minigames";

const key = "virtual-life-web:v3:slot:0";
const city = experiencedCity({
  ...createSave({
    name: "晨曦玩家",
    gender: "girl",
    birthday: { month: 3, day: 14 },
    bloodType: "A",
  }),
  education: "university",
  cash: 70_000,
  stats: { intellect: 600, morality: 600, charm: 600, fitness: 500 },
});
const ready: Save = {
  ...city,
  chenxi: {
    ...city.chenxi,
    introSeen: true,
    beast: { id: "b1", species: "shuoxin", level: 1, xp: 0 },
    gameStreak: 2,
  },
};

async function open(page: Page, save: Save) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(
    ({ key, save }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(save));
      Math.random = () => 0;
    },
    { key, save },
  );
  await page.goto("/?debug=chenxi");
  await page.getByRole("button", { name: "繼續遊戲" }).click();
  await page.locator("#use-0").click();
  await expect(page.locator("#roll")).toBeEnabled({ timeout: 15_000 });
}

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
]) {
  test.describe(`晨曦加碼與預載 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    test("小遊戲顯示加碼與連勝，背景預載不擋住棋盤", async ({ page }, info) => {
      await open(page, ready);
      await expect
        .poll(() =>
          page.locator("html").getAttribute("data-chenxi-idle-preload"),
        )
        .toBe("done");
      await expect(page.locator(".hud-ngplus")).toContainText("小遊戲連勝 2");
      await page.locator("[aria-controls=hud-menu]:visible").first().click();
      await page
        .getByRole("button", {
          name: `小遊戲：${cityMinigameNames.commute}`,
          exact: true,
        })
        .click();
      const dialog = page.locator(".chenxi-commute[open]");
      await expect(dialog).toBeVisible();
      await expect(dialog.locator("[data-minigame-streak]")).toContainText(
        "連續 S 級：2",
      );
      await expect(
        dialog.getByRole("checkbox", { name: /加碼挑戰/ }),
      ).toBeVisible();
      await page.screenshot({
        path: info.outputPath(`stake-${viewport.width}x${viewport.height}.png`),
      });
      await dialog.getByRole("checkbox").check();
      await dialog.getByRole("button", { name: /跳過/ }).click();
      await expect(dialog).toContainText("加碼失敗");
      await dialog.getByRole("button", { name: "確定" }).click();
      const after = await page.evaluate(
        (slot) => JSON.parse(localStorage.getItem(slot)!),
        key,
      );
      expect(after.cash).toBe(ready.cash - 2000 + 3000);
      expect(after.chenxi.gameStreak).toBe(0);
    });
  });
}

test.describe("二週目繼承", () => {
  test.use({ viewport: { width: 1280, height: 720 } });
  test("重玩可選二週目並繼承前世職業", async ({ page }, info) => {
    const cleared = withOutcome(defeatBoss(qualifiedBossFixture()), "cleared");
    cleared.chenxi.job = "廚師";
    cleared.chenxi.history = { 廚師: 2 };
    cleared.stats = {
      intellect: 800,
      morality: 800,
      charm: 800,
      fitness: 800,
    };
    await page.addInitScript(
      ({ key, save }) => {
        localStorage.setItem(key, JSON.stringify(save));
      },
      { key, save: cleared },
    );
    await page.goto("/");
    await page.getByRole("button", { name: "重玩晨曦市", exact: true }).click();
    const replay = page.getByRole("dialog", { name: "重玩晨曦市" });
    await expect(replay.getByRole("button", { name: "二週目" })).toBeVisible();
    await replay.getByRole("button", { name: "二週目" }).click();
    const plus = page.getByRole("dialog", { name: "二週目" });
    await expect(plus).toBeVisible();
    await plus.getByLabel("限定回合（45 回）").check();
    await page.screenshot({
      path: info.outputPath("ngplus-1280x720.png"),
    });
    await plus.getByRole("button", { name: "開始二週目" }).click();
    await expect(page.locator("#roll")).toBeEnabled({ timeout: 20_000 });
    const next = await page.evaluate(
      (slot) => JSON.parse(localStorage.getItem(slot)!),
      key,
    );
    expect(next.chenxi.ngPlus.pastJob).toBe("廚師");
    expect(next.chenxi.ngPlus.turnLimit).toBe(45);
    expect(next.stats.intellect).toBeGreaterThan(
      cleared.chenxiStart!.stats.intellect,
    );
    await expect(page.locator(".hud-turn")).toContainText("45");
    await expect(page.locator(".hud-ngplus")).toContainText("前世・廚師");
  });
});
