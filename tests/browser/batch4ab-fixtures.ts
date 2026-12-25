import type { Page } from "@playwright/test";
import type { Save } from "../../src/game/saves";

export const batch4abSlot = "virtual-life-web:v3:slot:0";

export async function continueBatch4ab(page: Page) {
  await page.getByRole("button", { name: "繼續遊戲", exact: true }).click();
  await page.locator("#use-0").click();
}

export async function loadBatch4ab(
  page: Page,
  save: Save,
  dice: number[] = [],
) {
  await page.addInitScript(
    ({ slot, save, dice }) => {
      if (!localStorage.getItem(slot))
        localStorage.setItem(slot, JSON.stringify(save));
      document.addEventListener(
        "click",
        (event) => {
          if (!(event.target as Element).closest("#roll")) return;
          const queue = [...dice];
          Math.random = () => queue.shift() ?? 0.3;
        },
        true,
      );
    },
    {
      slot: batch4abSlot,
      save: { ...save, tutorial: { ...save.tutorial, skipped: true } },
      dice,
    },
  );
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await continueBatch4ab(page);
  await page.locator(".board-map").waitFor({ state: "visible" });
}

export function savedBatch4ab(page: Page): Promise<Save> {
  return page.evaluate(
    (slot) => JSON.parse(localStorage.getItem(slot)!),
    batch4abSlot,
  );
}

export async function captureBatch4ab(page: Page, name: string) {
  const directory = process.env.BATCH4AB_SCREENSHOTS;
  if (!directory) return;
  const { width, height } = page.viewportSize()!;
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.allSettled(
      [...document.images]
        .filter((image) => image.getClientRects().length)
        .map((image) => image.decode()),
    );
  });
  await page.screenshot({
    path: `${directory}/${width}x${height}-${name}.png`,
    animations: "disabled",
  });
}
