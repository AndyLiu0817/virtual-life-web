import { expect, test, type Page } from "@playwright/test";
import { BossBattle } from "../../src/game/boss-battle";
import { saveBossBattle } from "../../src/game/boss-flow";
import { bossFixture } from "../boss-fixtures";
import { bossDialog, loadPolishSave } from "./polish-fixtures";
import { captureBatch4ab } from "./batch4ab-fixtures";

test.describe.configure({ timeout: 60_000 });

const dialog = (page: Page) => page.locator(".battle-session[open]");
const speed = (page: Page) =>
  page.getByRole("button", { name: "戰鬥速度", exact: true });
const skip = (page: Page) =>
  page.getByRole("button", { name: "跳過動畫", exact: true });

async function openBattle(page: Page) {
  await page.evaluate(async () => {
    const saves = "/src/game/saves.ts";
    const rules = "/src/game/battle.ts";
    const view = "/src/battle-view.ts";
    const { createSave } = await import(saves);
    const { Battle, settleBattle } = await import(rules);
    const { playBattle } = await import(view);
    const save = createSave({
      name: "小晴",
      gender: "girl",
      birthday: { month: 5, day: 13 },
      bloodType: "A",
    });
    save.chenxi.hand = ["power", "tideguard", "charge", "dodge"];
    const enemy = {
      name: "黑幫手下丙",
      hp: 260,
      attack: 10,
      defense: 4,
      speed: 1,
      level: 1,
    };
    const battle = new Battle(save, enemy, () => 0.5);
    void playBattle(document.body, battle, false, () =>
      settleBattle(battle, () => 0.5),
    );
  });
  await expect(dialog(page)).toBeVisible();
}

async function selectCard(page: Page) {
  await dialog(page).locator('button[data-card-id="power"]').first().click();
}

function playRound(page: Page) {
  return dialog(page).locator('button[data-battle-action="play"]');
}

function measuredRound(page: Page): Promise<number> {
  return playRound(page).evaluate((button: HTMLButtonElement) => {
    const battle = button.closest("dialog")!;
    return new Promise<number>((resolve) => {
      let started: number | undefined;
      const observer = new MutationObserver(() => {
        if (battle.hasAttribute("data-playing")) started ??= performance.now();
        else if (started !== undefined) {
          observer.disconnect();
          resolve(performance.now() - started);
        }
      });
      observer.observe(battle, {
        attributes: true,
        attributeFilter: ["data-playing"],
      });
      button.click();
    });
  });
}

function health(page: Page) {
  return dialog(page)
    .getByRole("progressbar")
    .evaluateAll((bars) =>
      bars.map((bar) => (bar as HTMLProgressElement).value),
    );
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test.describe(`戰鬥速度 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    test("速度循環並重載保留，2× 縮短同一回合", async ({ page }) => {
      await page.goto("/");
      await openBattle(page);
      await expect(speed(page)).toHaveText("速度 1×");
      await expect(skip(page)).toBeDisabled();
      await captureBatch4ab(page, "battle-controls");
      await selectCard(page);
      const normal = await measuredRound(page);
      const normalHp = await health(page);

      await speed(page).click();
      await expect(speed(page)).toHaveText("速度 2×");
      await speed(page).click();
      await expect(speed(page)).toHaveText("速度 3×");
      await speed(page).click();
      await expect(speed(page)).toHaveText("速度 1×");
      await speed(page).click();
      await page.reload();
      await openBattle(page);
      await expect(speed(page)).toHaveText("速度 2×");
      await expect(dialog(page)).toHaveAttribute("data-battle-speed", "2");
      await selectCard(page);
      const fast = await measuredRound(page);
      expect(fast).toBeLessThan(normal * 0.8);
      expect(await health(page)).toEqual(normalHp);
    });

    test("跳過按鈕與擂台都能跳過，血量和完整播放相同", async ({ page }) => {
      await page.goto("/");
      await openBattle(page);
      await selectCard(page);
      await measuredRound(page);
      const normalHp = await health(page);
      await page.clock.install();
      for (const target of ["button", "arena"]) {
        await page.reload();
        await openBattle(page);
        await selectCard(page);
        await page.clock.pauseAt(
          new Date((await page.evaluate(() => Date.now())) + 2000),
        );
        await playRound(page).click();
        await expect(skip(page)).toBeEnabled();
        await expect(
          dialog(page).locator('[data-battle-action^="card-"]').first(),
        ).toBeDisabled();
        if (target === "button") await skip(page).click();
        else
          await dialog(page)
            .locator(".battle-arena")
            .click({ position: { x: 8, y: 120 } });
        await expect(skip(page)).toBeDisabled();
        await expect(dialog(page)).toHaveAttribute("data-round", "1");
        await expect(
          dialog(page).locator("[data-pose], .battle-hits > *, .battle-fx"),
        ).toHaveCount(0);
        await expect(
          dialog(page).locator('[data-battle-action^="card-"]:enabled').first(),
        ).toBeEnabled();
        expect(await health(page)).toEqual(normalHp);
        await page.clock.resume();
      }
    });

    test("追獵者戰鬥可以加速與跳過招式", async ({ page }) => {
      const save = bossFixture(14, "shanleng");
      const battle = new BossBattle(save, () => 0.5, 712);
      await loadPolishSave(page, saveBossBattle(save, battle), {
        random: 0.5,
        motion: true,
      });
      const boss = bossDialog(page);
      await expect(speed(page)).toHaveText("速度 1×");
      await speed(page).click();
      await expect(boss).toHaveAttribute("data-battle-speed", "2");
      await boss.locator('[data-hunter-action="pass"]').click();
      await page.clock.install();
      await page.clock.pauseAt(
        new Date((await page.evaluate(() => Date.now())) + 2000),
      );
      await boss.locator('[data-hunter-action="skill"]').click();
      await expect(skip(page)).toBeEnabled();
      await skip(page).click();
      await expect(boss).not.toHaveAttribute("data-playing", "");
      await expect(boss.locator('[data-hunter-action="pass"]')).toBeEnabled();
      await expect(boss.locator("[data-skill-frame], .battle-fx")).toHaveCount(
        0,
      );
      await expect(skip(page)).toBeDisabled();
    });
  });
}
