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

for (const [name, save] of Object.entries(boards)) {
  test(`${name} 橫向資訊欄與棋盤高度`, async ({ page }) => {
    await loadBatch4ab(page, save);
    for (const viewport of [
      { width: 1280, height: 720 },
      { width: 1366, height: 768 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(viewport);
      const hud = (await page.locator(".board-controls").boundingBox())!;
      const map = (await page.locator(".board-map").boundingBox())!;
      // The map starts below both HUD margins.
      expect(hud.y + hud.height).toBeLessThanOrEqual(map.y);
      expect(map.y / viewport.height).toBeLessThanOrEqual(0.2);
      expect(map.height / viewport.height).toBeGreaterThanOrEqual(0.78);
      expect(map.y + map.height).toBe(viewport.height);
      if (save.stage === "chenxi") {
        const progress = (await page
          .locator(".chenxi-progress")
          .boundingBox())!;
        const battle = (await page
          .locator(".chenxi-hud-battle")
          .boundingBox())!;
        expect(progress.x + progress.width).toBeLessThanOrEqual(battle.x);
        expect(progress.y + progress.height / 2).toBeCloseTo(
          battle.y + battle.height / 2,
          0,
        );
      }
    }
  });

  test(`${name} 1280×800 橫向座標與基準一致`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.addInitScript(() => {
      localStorage.setItem("virtual-life-web.hud-collapsed", "1");
    });
    await loadBatch4ab(page, save);
    await expect(page.locator(".board-status")).toHaveAttribute(
      "data-collapsed",
      "",
    );
    await expect(page.locator(".hud-collapse")).toBeHidden();
    const { current, baseline } = await page.evaluate(async () => {
      await document.fonts.ready;
      const position = () =>
        [".board-status", ".board-map", "#roll"].map((selector) => {
          const { x, y, width, height } = document
            .querySelector(selector)!
            .getBoundingClientRect();
          return [x, y, width, height];
        });
      const current = position();

      // Recreate the desktop HUD structure from b8ff72f in the same
      // browser, so system font metrics stay identical for both samples.
      const status = document.querySelector(".board-status")!;
      const original = status.cloneNode(true) as HTMLElement;
      const secondary = original.querySelector(".hud-secondary")!;
      const attached = secondary.querySelector(".hud-attached")!;
      secondary.replaceWith(secondary.querySelector(".hud-summary")!);
      original.append(attached);
      original.removeAttribute("data-collapsed");
      status.replaceWith(original);
      const baseline = position();
      original.replaceWith(status);
      return { current, baseline };
    });
    for (const [index, box] of current.entries())
      for (const [dimension, value] of box.entries())
        expect(
          Math.abs(value - baseline[index][dimension]),
        ).toBeLessThanOrEqual(1);

    const [status, map, roll] = current;
    expect(map[0]).toBe(0);
    expect(map[2]).toBe(1280);
    expect(map[1] + map[3]).toBe(800);
    expect(status[1] + status[3]).toBeLessThan(map[1]);
    expect(roll[0] + roll[2]).toBe(1260);
    expect(roll[1] + roll[3]).toBe(780);
    await captureBatch4ab(page, `${save.stage}-landscape`);
  });
}
