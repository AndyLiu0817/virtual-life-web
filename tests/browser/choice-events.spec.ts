import { expect, test } from "@playwright/test";
import { chooseClub } from "../../src/game/clubs";
import { createSave } from "../../src/game/saves";
import { experiencedCity } from "./tutorial-fixtures";
import {
  captureBatch4ab,
  continueBatch4ab,
  loadBatch4ab,
  savedBatch4ab,
} from "./batch4ab-fixtures";
import { insuredAmount } from "../../src/game/map-card-state";
import { dismissQuestBoard } from "./polish-fixtures";

test.describe.configure({ timeout: 60_000 });

const opening = chooseClub(
  createSave({
    gender: "boy",
    name: "小宇",
    birthday: { month: 3, day: 21 },
    bloodType: "A",
  }),
  "junior",
  "study",
);

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test.describe(`選擇型事件 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, reducedMotion: "reduce" });

    test("國中事件等玩家選 B 才結算並儲存結果", async ({ page }) => {
      const initial = { ...opening, boardTile: 29, previousTile: 28 };
      await loadBatch4ab(page, initial, [0.3, 0.1, 0.1, 0.8, 0, 0.575]);
      const roll = page.locator("#roll");
      const choice = page.locator(".activity-dialog[open]");
      const result = page.locator(".event-dialog[open]:not(.activity-dialog)");
      await roll.click();
      await expect(choice).toContainText("白鷺鷥補習班");
      await expect(choice.locator(".event-label")).toHaveText("選擇事件");
      await expect(choice.getByRole("button")).toHaveCount(2);
      await expect(choice.getByRole("button").first()).toContainText(
        "現金 ＋500 元 ・ 道德 −6",
      );
      await expect(choice.getByRole("button").last()).toContainText(
        "道德 ＋14 ・ 智力 ＋6",
      );
      await expect(choice.locator(".event-illustration")).toHaveAttribute(
        "src",
        /junior-good-12_m/,
      );
      await page.keyboard.press("Escape");
      await page.mouse.click(2, 2);
      await expect(choice).toBeVisible();
      await captureBatch4ab(page, "school-choice");
      const pendingSave = await savedBatch4ab(page);
      expect(pendingSave).toMatchObject({
        boardTile: 29,
        experience: 0,
        stats: initial.stats,
      });
      await page.reload();
      await continueBatch4ab(page);
      await expect(page.locator(".board-pawn")).toHaveAttribute(
        "data-tile",
        "29",
      );
      await roll.click();
      await choice.getByRole("button", { name: /免費教大家/ }).click();
      await expect(result).toContainText(
        "你把單字寫在河堤上，大家念完都跟你道謝。",
      );
      await expect(result.locator("#event-result")).toHaveText(
        "道德 ＋14 ・ 智力 ＋6 ・ 人生經驗 ＋5",
      );
      await captureBatch4ab(page, "school-result");
      await result.getByRole("button", { name: "確定" }).click();
      await expect(roll).toBeEnabled();
      expect(await savedBatch4ab(page)).toMatchObject({
        experience: 5,
        boardTile: 31,
        stats: {
          morality: initial.stats.morality + 14,
          intellect: initial.stats.intellect + 6,
        },
      });
    });

    for (const insured of [false, true]) {
      test(
        insured
          ? "晨曦市選擇扣款後可以使用保險單"
          : "晨曦市現金不足時停用付費選項",
        async ({ page }) => {
          const save = experiencedCity(opening);
          const initial = {
            ...save,
            cash: insured ? 5000 : 1000,
            boardTile: 1,
            previousTile: 0,
            chenxi: {
              ...save.chenxi,
              introSeen: true,
              mapHand: insured ? ["insurance" as const] : [],
            },
          };
          await loadBatch4ab(page, initial, [0, 0, 0.8, 0, 0.4]);
          const roll = page.locator("#roll");
          await roll.click();
          const choice = page.locator(".activity-dialog[open]");
          const pay = choice.getByRole("button", { name: /請假補眠/ });
          await expect(choice).toContainText("熬夜追劇");
          await expect(choice.getByRole("button")).toHaveCount(2);
          expect(await savedBatch4ab(page)).toMatchObject({
            boardTile: 1,
            cash: initial.cash,
          });
          if (insured) {
            await pay.click();
            const insurance = page.locator(".board-dialog[open]");
            await expect(insurance).toContainText("要使用「保險單」嗎？");
            await insurance
              .getByRole("button", { name: "使用", exact: true })
              .click();
          } else {
            await expect(pay).toBeDisabled();
            await expect(pay).toContainText(
              "現金 −3,000 元 ・ 體能 ＋12・現金不足",
            );
            await captureBatch4ab(page, "city-choice");
            await choice.getByRole("button", { name: /硬撐去上班/ }).click();
          }
          const result = page.locator(
            ".event-dialog[open]:not(.activity-dialog)",
          );
          await expect(result).toContainText(
            insured
              ? "你請了半天假，醒來終於記得結局。"
              : "你在會議上打了三個哈欠，主管都看到了。",
          );
          await expect(result).toContainText(
            insured ? "體能 ＋12" : "智力 −25、魅力 −6",
          );
          await expect(result).toContainText("人生經驗 ＋5");
          await result.getByRole("button", { name: "確定" }).click();
          await dismissQuestBoard(page);
          await expect(roll).toBeEnabled();
          expect(await savedBatch4ab(page)).toMatchObject({
            experience: initial.experience + 5,
            boardTile: 3,
            cash: initial.cash - (insured ? insuredAmount(3000) : 0),
            chenxi: { mapHand: [] },
          });
        },
      );
    }
  });
}
