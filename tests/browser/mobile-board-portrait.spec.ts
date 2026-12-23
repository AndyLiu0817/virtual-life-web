import { expect, test, type Page } from "@playwright/test";
import { chooseClub } from "../../src/game/clubs";
import { createSave, type Save } from "../../src/game/saves";
import { enterSchool } from "../../src/game/school";
import { experiencedCity } from "./tutorial-fixtures";
import {
  captureBatch4ab,
  continueBatch4ab,
  loadBatch4ab,
} from "./batch4ab-fixtures";

test.describe.configure({ timeout: 60_000 });

const junior = chooseClub(
  createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
  "junior",
  "study",
);
const high = chooseClub(
  { ...enterSchool(junior, "high"), stageIntroSeen: ["high"] },
  "high",
  "study",
);
const university = chooseClub(
  {
    ...enterSchool(high, "university"),
    stageIntroSeen: ["high", "university"],
    major: "cs",
  },
  "university",
  "study",
);
const city = experiencedCity(university);
const boards: Record<string, Save> = {
  國中: junior,
  高中: high,
  大學: university,
  晨曦市: { ...city, chenxi: { ...city.chenxi, introSeen: true } },
};

async function assertPawnInMap(page: Page) {
  const map = (await page.locator(".board-map").boundingBox())!;
  const pawn = (await page.locator(".board-pawn").boundingBox())!;
  expect(pawn.x + pawn.width / 2).toBeGreaterThan(map.x);
  expect(pawn.x + pawn.width / 2).toBeLessThan(map.x + map.width);
  expect(pawn.y + pawn.height / 2).toBeGreaterThan(map.y);
  expect(pawn.y + pawn.height / 2).toBeLessThan(map.y + map.height);
  const zoom = await page
    .locator(".board-world")
    .evaluate((world) =>
      Number((world as HTMLElement).style.getPropertyValue("--board-zoom")),
    );
  expect(zoom).toBe(2.3);
}

test.use({ reducedMotion: "reduce" });

for (const viewport of [
  { width: 390, height: 844 },
  { width: 360, height: 780 },
]) {
  for (const [name, save] of Object.entries(boards)) {
    test(`${name} ${viewport.width}×${viewport.height} 浮動操作列、狀態列收合與鏡頭`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await loadBatch4ab(page, save);
      const map = page.locator(".board-map");
      const status = page.locator(".board-status");
      const menu = page.locator(".hud-menu-trigger");
      const roll = page.locator("#roll");
      const collapse = page.locator(".hud-collapse");
      const city = save.stage === "chenxi";
      const short = 844 - viewport.height;
      const expandedMin = (city ? 640 : 700) - short;
      const collapsedMin = (city ? 740 : 760) - short;
      const mapBox = (await map.boundingBox())!;
      expect(mapBox.height).toBeGreaterThanOrEqual(expandedMin);
      expect(mapBox.y + mapBox.height).toBe(viewport.height);
      expect(
        (await page.locator(".hud-bottom").boundingBox())!.height,
      ).toBeLessThanOrEqual(120);
      await expect(page.locator(".hud-avatar-mobile")).toBeHidden();
      await expect(menu).toBeInViewport({ ratio: 1 });
      await expect(roll).toBeInViewport({ ratio: 1 });
      await menu.click();
      await expect(page.locator("#hud-menu")).toBeVisible();
      await page.keyboard.press("Escape");
      await roll.click({ trial: true });
      await assertPawnInMap(page);
      if (!short) await captureBatch4ab(page, `${save.stage}-expanded`);
      await collapse.click();
      await expect(collapse).toHaveText("展開");
      await expect(collapse).toHaveAttribute("aria-expanded", "false");
      expect((await status.boundingBox())!.height).toBeLessThanOrEqual(60);
      const cashFits = await status
        .locator(".hud-cash .hud-value")
        .evaluate((value) => value.scrollWidth <= value.clientWidth);
      expect(cashFits).toBe(true);
      expect((await map.boundingBox())!.height).toBeGreaterThanOrEqual(
        collapsedMin,
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(viewport.width);
      for (const selector of [
        ".hud-avatar-compact",
        ".hud-cash",
        ".hud-turn",
        ...(city ? ["#chenxi-hp"] : []),
      ])
        await expect(status.locator(selector)).toBeVisible();
      for (const selector of [
        ".hud-stats",
        ".hud-date",
        ...(city ? [".chenxi-progress", "#battle-hand"] : []),
      ])
        await expect(status.locator(selector)).toBeHidden();
      await assertPawnInMap(page);
      if (!short) await captureBatch4ab(page, `${save.stage}-collapsed`);
      await page.reload({ waitUntil: "domcontentloaded" });
      await continueBatch4ab(page);
      await page.locator(".board-map").waitFor({ state: "visible" });
      await expect(collapse).toHaveText("展開");
      await collapse.click();
      await expect(collapse).toHaveText("收合");
      expect((await map.boundingBox())!.height).toBe(mapBox.height);
      await assertPawnInMap(page);
    });
  }
}

test("擲骰走一步後鏡頭仍看得到棋子", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const save = {
    ...junior,
    boardTile: 29,
    previousTile: 28,
    deity: { id: "lost-envoy" as const, remainingTurns: 2 },
  };
  await loadBatch4ab(page, save, [0.3, 0, 0]);
  await page.locator(".hud-collapse").click();
  await page.locator("#roll").click();
  await expect(page.locator(".board-pawn")).toHaveAttribute("data-tile", "30");
  await assertPawnInMap(page);
});

// Measured on b8ff72f with the same fixtures at 1280×800.
const landscapeBaseline: Record<string, number[][]> = {
  junior: [
    [28, 21, 1116.125, 144],
    [0, 185, 1280, 615],
    [1168, 688, 92, 92],
  ],
  high: [
    [28, 21, 1116.125, 144],
    [0, 185, 1280, 615],
    [1168, 688, 92, 92],
  ],
  university: [
    [28, 21, 1116.125, 159.34375],
    [0, 200.34375, 1280, 599.65625],
    [1168, 688, 92, 92],
  ],
  chenxi: [
    [28, 21, 1020.875, 188.40625],
    [0, 245, 1280, 555],
    [1168, 688, 92, 92],
  ],
};

for (const [name, save] of Object.entries(boards)) {
  test(`${name} 1280×800 橫向座標與基準一致`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await loadBatch4ab(page, save);
    const current = await page.evaluate(() =>
      [".board-status", ".board-map", "#roll"].map((selector) => {
        const { x, y, width, height } = document
          .querySelector(selector)!
          .getBoundingClientRect();
        return [x, y, width, height];
      }),
    );
    for (const [index, box] of current.entries())
      for (const [dimension, value] of box.entries())
        expect(
          Math.abs(value - landscapeBaseline[save.stage][index][dimension]),
        ).toBeLessThanOrEqual(1);
    await expect(page.locator(".hud-collapse")).toBeHidden();
    await captureBatch4ab(page, `${save.stage}-landscape`);
  });
}
