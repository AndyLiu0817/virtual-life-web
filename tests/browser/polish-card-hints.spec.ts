import { expect, test, type Page } from "@playwright/test";
import { bossFixture } from "../boss-fixtures";
import { polishCapture, polishViewports, textLines } from "./polish-fixtures";

async function openHand(page: Page) {
  await page.goto("/");
  await page.evaluate(
    async (save) => {
      const rules = "/src/game/battle.ts";
      const view = "/src/battle-view.ts";
      const { Battle, settleBattle } = await import(rules);
      const { playBattle } = await import(view);
      const random = () => 0.999;
      const battle = new Battle(
        save,
        {
          name: "裂稜",
          species: "lieleng",
          level: 14,
          hp: 120,
          attack: 10,
          defense: 10,
          speed: 10,
        },
        random,
      );
      void playBattle(document.body, battle, false, () =>
        settleBattle(battle, random),
      );
    },
    {
      ...bossFixture(),
      chenxi: {
        ...bossFixture().chenxi,
        hand: [
          "power",
          "berserk",
          "critical",
          "charge",
          "firstaid",
          "allheal",
          "seal",
          "escape",
        ],
      },
    },
  );
  return page.locator(".battle-session[open]");
}

for (const viewport of polishViewports) {
  test(`卡牌提示 ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const battle = await openHand(page);
    const card = (index: number) =>
      battle.locator(`[data-battle-action="card-${index}"]`);
    const hint = battle.locator(".battle-card-hint");
    const combo = battle.locator(".battle-combo");

    async function expectHintClearance() {
      await expect(hint).toBeVisible();
      const geometry = await hint.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const deck = el.closest(".battle-deck")!.getBoundingClientRect();
        const buttons = el
          .closest(".battle-controls")!
          .querySelectorAll(
            '[data-battle-action="attack"], [data-battle-action="play"]',
          );
        return {
          inDeck: box.left >= deck.left - 1 && box.right <= deck.right + 1,
          overlaps: Array.from(buttons).some((button) => {
            const other = button.getBoundingClientRect();
            return (
              box.left < other.right &&
              box.right > other.left &&
              box.top < other.bottom &&
              box.bottom > other.top
            );
          }),
        };
      });
      expect(geometry).toEqual({ inDeck: true, overlaps: false });
    }

    await expect(card(3)).toHaveAccessibleName(/萬用/);
    await card(3).click();
    await polishCapture(page, "13-card-wild");
    await expectHintClearance();
    await card(3).click();

    await card(0).click();
    await card(1).click();
    await polishCapture(page, "14-card-chain");
    expect(await textLines(combo)).toEqual(["靈能連鎖・火", "再 1 張可必殺"]);
    await expect(card(4)).toBeDisabled();

    // A third support card still permits the chain, but fills the selection.
    await card(6).click();
    await expect(combo).toContainText("靈能連鎖・火");
    await expect(combo).not.toContainText("再 1 張可必殺");
    await expect(card(2)).toBeDisabled();
    await card(6).click();

    await card(2).click();
    await polishCapture(page, "12-card-special");
    await expect(combo).not.toContainText("已選滿 3 張");
    await expect(hint).toHaveText("已選滿 3 張");
    await expectHintClearance();
  });
}
