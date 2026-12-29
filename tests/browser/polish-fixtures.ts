import { afterCityTutorial } from "./tutorial-fixtures";
import { expect, type Locator, type Page } from "@playwright/test";
import type { Save } from "../../src/game/saves";

export const polishViewports = [
  { width: 390, height: 844 },
  { width: 360, height: 780 },
  { width: 1280, height: 800 },
];

export const bossDialog = (page: Page) => page.locator(".hunter-battle[open]");
export const scriptDialog = (page: Page) =>
  page.locator(".chenxi-script[open]");

export async function loadPolishSave(
  page: Page,
  save: Save,
  {
    random = 0,
    motion = false,
    waitUntil = "load",
  }: {
    random?: number;
    motion?: boolean;
    waitUntil?: "load" | "domcontentloaded";
  } = {},
) {
  await page.emulateMedia({
    reducedMotion: motion ? "no-preference" : "reduce",
  });
  await page.addInitScript(
    ({ save, random }) => {
      const key = "virtual-life-web:v3:slot:0";
      // Boss deals hash the city-entry snapshot, including its timestamp.
      const updatedAt = "2026-12-10T00:00:00.000Z";
      save.updatedAt = updatedAt;
      if (save.chenxiStart) save.chenxiStart.updatedAt = updatedAt;
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(save));
      Math.random = () => random;
    },
    { save: afterCityTutorial(save), random },
  );
  await page.goto("/?debug=chenxi", { waitUntil });
  await page.getByRole("button", { name: "繼續遊戲", exact: true }).click();
  await page.locator("#use-0").click();
}

export const starterCards = (page: Page) =>
  page.getByRole("dialog", { name: "獲得 2 張卡片" });

export const confirmStarterCards = (page: Page) =>
  starterCards(page).getByRole("button", { name: "確認", exact: true }).click();

export async function jumpPolishTile(page: Page, tile: number) {
  await expect(page.locator("#roll")).toBeEnabled();
  await page.evaluate((index) => {
    void (
      window as unknown as { __chenxiJump(tile: number): Promise<void> }
    ).__chenxiJump(index);
  }, tile);
}

export async function startPolishBoss(page: Page) {
  await expect(page.locator("#roll")).toBeEnabled();
  await page.locator("[aria-controls=hud-menu]:visible").first().click();
  await page.locator('[data-chenxi-debug="boss-start"]').click();
  for (const scene of ["intro", "opening"])
    await page
      .locator(`.chenxi-script[data-scene="boss-${scene}"]`)
      .getByRole("button", { name: "跳過", exact: true })
      .click();
  await expect(bossDialog(page)).toBeVisible();
}

export function textLines(locator: Locator) {
  return locator.evaluate((element) => {
    const lines = new Map<number, string>();
    const text = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (text.nextNode()) {
      const node = text.currentNode;
      const value = node.textContent ?? "";
      for (let index = 0; index < value.length; index++) {
        range.setStart(node, index);
        range.setEnd(node, index + 1);
        const rect = range.getBoundingClientRect();
        if (!rect.width) continue;
        const top =
          [...lines.keys()].find((y) => Math.abs(y - rect.top) < 2) ?? rect.top;
        lines.set(top, (lines.get(top) ?? "") + value[index]);
      }
    }
    return [...lines].sort(([a], [b]) => a - b).map(([, line]) => line.trim());
  });
}

export async function noHorizontalOverflow(dialog: Locator) {
  await expect(dialog).toBeVisible();
  await expect
    .poll(() =>
      dialog.evaluate((element) =>
        Math.max(
          element.scrollWidth - element.clientWidth,
          document.documentElement.scrollWidth - innerWidth,
        ),
      ),
    )
    .toBeLessThanOrEqual(1);
}

export async function dismissQuestBoard(page: Page) {
  const board = page.locator("dialog.chenxi-quest-board[open]");
  const script = page.locator(".chenxi-script[open]");
  const deadline = Date.now() + 1200;
  while (Date.now() < deadline) {
    if (await board.isVisible()) {
      await board.getByRole("button", { name: /^(先不接|關閉)$/ }).click();
      await expect(board).toBeHidden();
      return;
    }
    if (await script.count()) return;
    await page.waitForTimeout(40);
  }
}

export async function polishCapture(page: Page, name: string) {
  const out = process.env.POLISH_SCREENSHOTS;
  if (!out) return;
  const { width, height } = page.viewportSize()!;
  await page.screenshot({
    path: `${out}/${width}x${height}-${name}.jpg`,
    quality: 90,
  });
}
