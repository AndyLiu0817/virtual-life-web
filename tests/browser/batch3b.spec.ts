import { expect, test, type Page, type Locator } from "@playwright/test";
import {
  lifeEventCategories,
  lifeEventTuning,
} from "../../src/data/chenxi-life-events";
import { districtLabel } from "../../src/data/chenxi-board";
import type { Save } from "../../src/game/saves";
import {
  button,
  cityParty,
  dialog,
  load,
  openHud,
  result,
  roll,
  saved,
} from "./chenxi-beasts-party-fixtures";
import {
  dismissQuestBoard,
  jumpPolishTile,
  noHorizontalOverflow,
} from "./polish-fixtures";

test.describe.configure({ mode: "parallel" });

const rivalStation = {
  id: "b3",
  species: "qinglv",
  level: 3,
  xp: 17,
  owner: "shadow",
  invested: 0,
};
const reserve = { id: "b2", species: "mingzhu", level: 7, xp: 23 };
const district = districtLabel(1);
const stationTitle = `派駐靈獸・${district}`;
const tile = (page: Page, id: number) =>
  page.locator(`.board-tile[data-tile="${id}"]`);
const opened = (page: Page) => page.locator("dialog[open]").last();

function scenario() {
  const save = cityParty([30]);
  save.chenxi.beastSeq = 3;
  save.chenxi.economy.beastHouse = [reserve];
  return save;
}

async function take(page: Page, name: string, surface?: Locator) {
  if (surface) {
    await expect(surface).toBeInViewport({ ratio: 1 });
    await noHorizontalOverflow(surface);
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  const folder = process.env.BATCH3B_SCREENSHOTS;
  if (!folder || test.info().repeatEachIndex !== 0) return;
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(
        document.querySelectorAll<HTMLImageElement>("dialog[open] img"),
        (img) => img.decode(),
      ),
    );
  });
  const { width, height } = page.viewportSize()!;
  await page.screenshot({
    path: `${folder}/${name}-${width}x${height}.jpg`,
    animations: "disabled",
    quality: 85,
  });
}

async function rng(page: Page, values: number[], fallback = 0) {
  await page.evaluate(
    ({ values, fallback }) => {
      Math.random = () => values.shift() ?? fallback;
    },
    { values, fallback },
  );
}

function eventRoll(category: number, no: number) {
  const events = lifeEventCategories[category];
  const index = events.findIndex((event) => event.no === no);
  const weights = events.map((event) => lifeEventTuning.weights[event.rarity]);
  const before = weights.slice(0, index).reduce((a, b) => a + b, 0);
  return [
    (category + 0.5) / lifeEventCategories.length,
    (before + 0.5) / weights.reduce((a, b) => a + b, 0),
  ];
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test.describe(`${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, hasTouch: viewport.width === 390 });
    test.describe.configure({ timeout: 60_000 });

    const changes = [
      [16, "story", ".chenxi-script[open]"],
      [20, "game", "dialog[open]"],
      [29, "job", ".board-dialog[open]"],
      [33, "story", ".chenxi-script[open]"],
      [42, "love", ".love-dialog[open]"],
      [46, "love", ".love-dialog[open]"],
      [47, "shop", "dialog[aria-label='晨曦道具店'][open]"],
      [51, "shop", "dialog[aria-label='晨曦道具店'][open]"],
    ] as const;

    test("棋盤格別符合新版配置", async ({ page }) => {
      await load(page, scenario());
      for (const [id, kind] of changes)
        await expect(tile(page, id)).toHaveAttribute("data-kind", kind);
      if (viewport.width === 390) {
        await page.locator("[aria-controls=hud-menu]:visible").first().click();
        await button(page, "看全圖").click();
      }
      await expect
        .poll(() =>
          page
            .locator(".board-world")
            .evaluate((el) =>
              Number(getComputedStyle(el).getPropertyValue("--board-zoom")),
            ),
        )
        .toBe(1);
      await take(page, "board");
    });

    for (const [id, kind, surface] of changes) {
      test(`第 ${id} 格開啟 ${kind} 流程`, async ({ page }) => {
        await load(page, scenario());
        await jumpPolishTile(page, id);
        const view = page.locator(surface).last();
        await expect(view).toBeVisible();
        if (kind === "job") await expect(view).toContainText("薪水");
        await take(page, `landing-${id}`, view);
      });
    }

    test("買下後派駐靈獸之家成員，再與隊伍成員交換", async ({ page }) => {
      const save = scenario();
      save.tutorial.cityLot = false;
      await load(page, save);
      await jumpPolishTile(page, 1);
      await button(opened(page), "買下").click();
      await button(opened(page), "確定").click();
      const tutorial = dialog(page, "派駐靈獸");
      await expect(tutorial).toContainText("也能花錢投資讓駐守靈獸升級");
      await take(page, "station-tutorial", tutorial);
      await button(tutorial, "知道了").click();
      const station = dialog(page, stationTitle);
      await expect(station).toContainText("目前沒有駐守靈獸");
      await take(page, "station", station);
      await station.getByRole("button", { name: /Lv7・靈獸之家/ }).click();
      await button(dialog(page, "投資駐守靈獸"), "先不投資").click();
      await expect(roll(page)).toBeEnabled();
      expect((await saved(page)).chenxi.economy.lots[1]).toMatchObject(reserve);
      await jumpPolishTile(page, 1);
      await expect(station).toContainText("目前駐守");
      await take(page, "station-swap", station);
      await station.getByRole("button", { name: /Lv30・隊伍/ }).click();
      await button(opened(page), "放棄").click();
      await expect(roll(page)).toBeEnabled();
      const { chenxi, cash } = await saved(page);
      expect(chenxi.party[0]).toEqual(reserve);
      expect(chenxi.economy.lots[1]).toMatchObject({
        id: "b1",
        owner: "player",
        invested: 0,
      });
      expect(chenxi.districts[1]).toEqual({
        owner: "player",
        level: 1,
        invested: 20000,
      });
      expect(cash).toBe(save.cash - 20000);
    });

    test("挑戰影的駐守靈獸並取得街區", async ({ page }) => {
      const save = scenario();
      save.chenxi.story.awakened = true;
      save.chenxi.districts[1] = { owner: "shadow", level: 2, invested: 40000 };
      save.chenxi.economy.lots[1] = rivalStation;
      await load(page, save);
      await jumpPolishTile(page, 1);
      const challenge = dialog(page, `${district}・影的駐守靈獸`);
      await take(page, "shadow-station-challenge", challenge);
      await button(challenge, "挑戰駐守靈獸").click();
      await button(page, "自動戰鬥").click();
      await expect(result(page)).toContainText("勝利");
      await button(result(page), "確定").click();
      const station = dialog(page, stationTitle);
      await expect(station).toBeVisible();
      const after = await saved(page);
      expect(after.chenxi.districts[1]).toEqual({
        owner: "player",
        level: 2,
        invested: 40000,
      });
      expect(after.chenxi.economy.lots[1]).toBeUndefined();
      expect(after.chenxi.party.at(-1)).toMatchObject({
        species: rivalStation.species,
        level: 3,
        xp: 17,
      });
      expect(after.cash).toBeGreaterThan(save.cash);
      await button(station, "不換").click();
    });

    test("曦樞完整顯示於平常戰場", async ({ page }) => {
      await load(page, scenario());
      await jumpPolishTile(page, 8);
      await button(page, "親自戰鬥").click();
      const stage = page.locator(".battle-stage");
      const opponent = stage.getByRole("img", { name: "曦樞" });
      await expect(opponent).toBeVisible();
      await expect
        .poll(() =>
          opponent.evaluate((el: HTMLImageElement) => el.naturalWidth),
        )
        .toBeGreaterThan(0);
      const arena = (await stage.boundingBox())!;
      const image = (await opponent.boundingBox())!;
      expect(image.x).toBeGreaterThanOrEqual(arena.x);
      expect(image.y).toBeGreaterThanOrEqual(arena.y);
      expect(image.x + image.width).toBeLessThanOrEqual(arena.x + arena.width);
      expect(image.y + image.height).toBeLessThanOrEqual(
        arena.y + arena.height,
      );
      await take(page, "legendary", opened(page));
    });

    test("親自戰鬥結果可同時顯示兩種卡片", async ({ page }) => {
      const save = scenario();
      save.stats.intellect = 9999;
      save.stats.fitness = 9999;
      save.chenxi.hand = ["seal", "judgment"];
      await load(page, save);
      await page.evaluate(() => {
        (
          window as unknown as {
            __chenxiBeasts: {
              setWild(spec: { species: string; level: number }): void;
            };
          }
        ).__chenxiBeasts.setWild({ species: "nixin", level: 1 });
      });
      await jumpPolishTile(page, 8);
      await button(page, "親自戰鬥").click();
      await page
        .getByRole("button", { name: /^天雷審判・/ })
        .first()
        .click();
      await button(page, "出牌").click();
      await expect(result(page)).toContainText("獲得戰鬥卡");
      await expect(result(page)).toContainText("獲得道具卡");
      await take(page, "two-card-drop", result(page));
    });

    for (const [category, no, line] of [
      [0, 4, "影：職級 −1"],
      [1, 6, "你：現金 −4,000"],
      [2, 10, "等級 +1"],
      [3, 14, "全市："],
      [4, 18, "你：晨光西町一 等級 +1"],
      [5, 22, "你：取得"],
      [6, 26, "你：獲得"],
      [7, 29, "你：下一回合暫停"],
    ] as const) {
      test(`人生無常第 ${no} 則的結果`, async ({ page }) => {
        const save = cityParty([5]);
        save.chenxi.shadow.jobLevel = 2;
        save.chenxi.districts[1] = {
          owner: "player",
          level: 1,
          invested: 20000,
        };
        await load(page, save);
        await rng(page, [0.9, ...eventRoll(category, no)]);
        await jumpPolishTile(page, 3);
        const event = lifeEventCategories[category].find(
          (event) => event.no === no,
        )!;
        const choice =
          no === 6
            ? "一次繳清"
            : no === 26
              ? "收下卡片"
              : no === 29
                ? "認了，今天休息"
                : undefined;
        if (choice) {
          const selection = page.locator(".activity-dialog[open]");
          await expect(selection.locator(".event-label")).toHaveText(
            "選擇事件",
          );
          await expect(selection.locator("#activity-title")).toHaveText(
            event.title,
          );
          await expect(selection.locator(".activity-option")).toHaveCount(2);
          await selection
            .getByRole("button", { name: new RegExp(choice) })
            .click();
        }
        const view = page.locator(".event-dialog[open]:not(.activity-dialog)");
        await expect(view.locator(".event-label")).toHaveText("人生無常");
        await expect(view.locator("#event-title")).toHaveText(event.title);
        await expect(view.locator("#event-text")).toHaveText(
          no === 6 ? "帳單繳清，手機終於完全屬於你。" : event.text,
        );
        await expect(view.locator("#event-result")).toContainText(line);
        if (no === 14) {
          const stocks = view.locator(".event-stock-label");
          await expect(stocks).toHaveCount(5);
          await expect(stocks.filter({ hasText: "書香街股價" })).toHaveCSS(
            "white-space",
            "nowrap",
          );
        }
        await take(page, `event-${no}`, view);
        if (no !== 29) return;
        await button(view, "確定").click();
        await dismissQuestBoard(page);
        await roll(page).click();
        await expect(opened(page)).toContainText("睡過頭的早晨・這回合暫停");
        await take(page, "skip-turn", opened(page));
        await button(opened(page), "確定").click();
        await expect(roll(page)).toBeEnabled();
        const after = await saved(page);
        expect(after.boardTile).toBe(3);
        expect(after.turn).toBe(save.turn + 1);
        expect(after.chenxi.lifeEffects.skipTurn).toBe(false);
      });
    }

    test("滿級街區的整修補助顯示無效果", async ({ page }) => {
      const save = cityParty([5]);
      save.chenxi.districts[1] = {
        owner: "player",
        level: 3,
        invested: 60000,
      };
      await load(page, save);
      await rng(page, [0.9, ...eventRoll(4, 18)]);
      await jumpPolishTile(page, 3);
      const line = page.locator(".event-dialog[open] #event-result");
      await expect(line).toContainText(`你：${district} 無效果`);
      await expect(line).not.toContainText("等級 0");
      expect((await saved(page)).chenxi.districts[1]).toEqual(
        save.chenxi.districts[1],
      );
    });

    test("影自己踩到事件格顯示結果", async ({ page }) => {
      const save = scenario();
      save.chenxi.shadow = {
        ...save.chenxi.shadow,
        active: true,
        tile: 1,
        jobLevel: 2,
        mapHand: [],
      };
      await load(page, save);
      await rng(page, eventRoll(0, 2));
      await page.evaluate(() => {
        void (
          window as unknown as {
            __chenxiMainline: { shadowTurn(dice: number[]): Promise<void> };
          }
        ).__chenxiMainline.shadowTurn([1, 1]);
      });
      const view = page.locator(".event-dialog[open]");
      await expect(view.locator(".event-label")).toHaveText("人生無常");
      await expect(view.locator("#event-text")).toHaveText(
        /^影踩到了人生無常。/,
      );
      await expect(view.locator("#event-result")).toContainText("影：職級 −1");
      await take(page, "shadow-event", view);
    });

    test("舊存檔的空地靈獸回到靈獸之家並退款", async ({ page }) => {
      const save: Save = scenario();
      save.chenxi.economy.beastHouse = [];
      save.chenxi.economy.lots[29] = {
        ...reserve,
        owner: "player",
        invested: 4000,
      };
      await load(page, save);
      await openHud(page, "#chenxi-beast");
      const menu = dialog(page, "靈獸");
      await menu.getByRole("tab", { name: /靈獸之家/ }).click();
      await expect(menu).toContainText("溟珠");
      await take(page, "migrated-beast", menu);
      await button(menu, "關閉").click();
      await jumpPolishTile(page, 6);
      await expect
        .poll(async () => (await saved(page)).cash)
        .toBe(save.cash + 4000);
      const loaded = await saved(page);
      expect(loaded.cash).toBe(save.cash + 4000);
      expect(loaded.chenxi.economy.lots[29]).toBeUndefined();
      expect(loaded.chenxi.economy.beastHouse).toEqual([reserve]);
    });
  });
}
