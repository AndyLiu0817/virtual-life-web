import { experiencedCity } from "./tutorial-fixtures";
import { dismissQuestBoard } from "./polish-fixtures";
import { expect, test, type Page } from "@playwright/test";
import { starters } from "../../src/data/beasts";
import { shopDiscount, shopItems } from "../../src/data/chenxi-economy";
import { rivalOwner } from "../../src/game/chenxi";
import { stationToll } from "../../src/game/chenxi-stations";
import { toll } from "../../src/game/chenxi";
import { createSave, type Save } from "../../src/game/saves";

const slot = "virtual-life-web:v3:slot:0";
const base = experiencedCity({
  ...createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
  cash: 70000,
});
const city: Save = {
  ...base,
  chenxi: {
    ...base.chenxi,
    introSeen: true,
    beast: { id: "b1", species: starters[0], level: 1, xp: 0 },
  },
};
type DebugWindow = Window & { __chenxiJump?: (tile: number) => Promise<void> };

async function load(page: Page, save = city, random = 0, debug = true) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(
    ({ key, initial, value }) => {
      localStorage.setItem(key, JSON.stringify(initial));
      Math.random = () => value;
    },
    { key: slot, initial: save, value: random },
  );
  await page.goto(debug ? "/?debug=chenxi" : "/");
  await page.getByRole("button", { name: "繼續遊戲" }).click();
  await page.locator("#use-0").click();
  await expect(page.locator("#roll")).toBeEnabled();
}

async function jump(page: Page, tile: number) {
  await expect(page.locator("#roll")).toBeEnabled();
  await page.evaluate((id) => {
    void (window as DebugWindow).__chenxiJump!(id);
  }, tile);
}

const by = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const dialog = (page: Page, name: string) =>
  page.getByRole("dialog", { name, exact: true });
const activeDialog = (page: Page) => page.locator("dialog[open]").last();
const saved = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!) as Save, slot);

async function menu(page: Page, label: string) {
  await page.locator("[aria-controls=hud-menu]:visible").first().click();
  await by(page, label).click();
}

for (const [orientation, viewport] of [
  ["portrait", { width: 390, height: 844 }],
  ["landscape", { width: 1280, height: 720 }],
] as const) {
  test.describe(`格子 A・${orientation}`, () => {
    test.use({ viewport, hasTouch: orientation === "portrait" });

    async function capture(page: Page, scene: string) {
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(viewport.width);
      const open = activeDialog(page);
      if (await open.count()) {
        expect(
          await open.evaluate((node) => node.scrollWidth - node.clientWidth),
        ).toBeLessThanOrEqual(1);
        const box = (await open.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
      }
      const folder = process.env.CHENXI_A_SCREENSHOTS;
      if (folder) {
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all(
            Array.from(
              document.querySelectorAll<HTMLImageElement>("dialog[open] img"),
            ).map((img) => img.decode().catch(() => {})),
          );
        });
        await page.screenshot({
          path: `${folder}/${scene}-${orientation}.png`,
          animations: "disabled",
        });
      }
    }

    for (const [scene, random, label, title] of [
      ["01-event-good", 0.39, "人生無常", "網紅來朝聖"],
      ["02-event-bad", 0.8, "人生無常", "幸好什麼事也沒發生。"],
      ["03-event-deity", 0, "神祇登場", "晴空爺"],
    ] as const) {
      test(`${label}・${title}`, async ({ page }) => {
        await load(page, city, random);
        await jump(page, 3);
        await expect(
          page.locator(".event-dialog[open] .event-label"),
        ).toHaveText(label);
        await expect(
          page.locator(
            scene === "02-event-bad" ? "#event-text" : "#event-title",
          ),
        ).toHaveText(title);
        expect((await saved(page)).experience).toBeGreaterThan(city.experience);
        await capture(page, scene);
        await by(page, "確定").click();
        await dismissQuestBoard(page);
        await expect(page.locator("#roll")).toBeEnabled();
        expect((await saved(page)).turn).toBe(city.turn);
      });
    }

    test("道具店折扣、購入、賣出與背包使用", async ({ page }) => {
      const seed = { ...city, chenxi: { ...city.chenxi, hp: 12, job: "門市" } };
      await load(page, seed);
      await jump(page, 15);
      const shop = dialog(page, "晨曦道具店");
      const row = (name: string) =>
        shop
          .locator("article")
          .filter({ has: page.getByText(name, { exact: true }) });
      const buy = (name: string) =>
        row(name).getByRole("button", { name: "購買" }).click();
      const price = Math.round(
        shopItems.lunchbox.price * shopDiscount.門市.rate,
      );
      await expect(row("便當")).toContainText(`折扣價 NT$${price}`);
      await expect(shop.getByText("靈獸零食")).toHaveCount(0);
      await capture(page, "04-shop-recovery");
      await buy("便當");
      await expect
        .poll(async () => (await saved(page)).cash)
        .toBe(city.cash - price);
      await by(page, "裝備").click();
      await expect(shop.locator("article")).toHaveCount(15);
      await capture(page, "05-shop-gear");
      const locked = async (name: string, reason: string) => {
        await expect(
          row(name).getByRole("button", { name: reason }),
        ).toBeDisabled();
      };
      const revisit = async (tile: number) => {
        await by(page, "離開").click();
        await jump(page, tile);
        await by(page, "裝備").click();
      };
      await locked("武器 Lv2", "需先購買 Lv1");
      await locked("武器 Lv3", "需先購買 Lv2");
      await buy("爪套 Lv1");
      await buy("武器 Lv1");
      await by(page, "回復道具").click();
      await by(page, "裝備").click();
      await locked("爪套 Lv2", "下次進商店開放");
      await locked("武器 Lv2", "下次進商店開放");
      await revisit(35);
      await locked("防具 Lv2", "需先購買 Lv1");
      await expect(row("爪套 Lv2").getByRole("button")).toBeEnabled();
      await buy("武器 Lv2");
      await locked("武器 Lv3", "下次進商店開放");
      await by(page, "戰鬥卡").click();
      await expect(shop.locator("article")).toHaveCount(5);
      await capture(page, "06-shop-cards");
      await shop.locator("header [data-sell]").click();
      await expect(row("武器 Lv1")).toBeVisible();
      await expect(row("武器 Lv2")).toHaveCount(0);
      await capture(page, "07-shop-sell");
      const cash = (await saved(page)).cash;
      await row("武器 Lv1").getByRole("button", { name: "賣出" }).click();
      await expect.poll(async () => (await saved(page)).cash).toBe(cash + 1500);
      await by(page, "回到商品").click();
      await by(page, "裝備").click();
      await locked("武器 Lv3", "下次進商店開放");
      await revisit(15);
      const before = (await saved(page)).cash;
      await buy("武器 Lv3");
      await expect
        .poll(async () => (await saved(page)).cash)
        .toBe(before - 36000);
      await by(page, "離開").click();
      await expect(page.locator("#roll")).toBeEnabled();
      await menu(page, "道具");
      const bag = dialog(page, "背包");
      await expect(bag.getByText("便當 × 1")).toBeVisible();
      await capture(page, "09-map-items");
      await bag.getByRole("button", { name: "使用", exact: true }).click();
      await expect(bag.getByText("便當 × 0")).toBeVisible();
      const used = await saved(page);
      expect(used.chenxi.hp).toBeGreaterThan(12);
      expect(used.chenxi.economy.items.lunchbox).toBe(0);
      await bag.getByRole("button", { name: "關閉" }).click();
    });

    test("現金不足時停用購買", async ({ page }) => {
      await load(page, { ...city, cash: shopItems.lunchbox.price - 1 });
      await jump(page, 35);
      const shop = dialog(page, "晨曦道具店");
      await expect(shop.getByRole("button", { name: "現金不足" })).toHaveCount(
        3,
      );
      await expect(
        shop.getByRole("button", { name: "現金不足" }).first(),
      ).toBeDisabled();
      await capture(page, "08-shop-insufficient");
      await by(page, "離開").click();
    });

    test("戰鬥中用便當並寫回剩餘數量", async ({ page }) => {
      const seed = {
        ...city,
        chenxi: {
          ...city.chenxi,
          hp: 20,
          hand: ["wall", "escape"],
          economy: {
            ...city.chenxi.economy,
            items: {
              ...city.chenxi.economy.items,
              lunchbox: 1,
              energyDrink: 1,
            },
          },
        },
      };
      await load(page, seed);
      await jump(page, 8);
      await by(page, "親自戰鬥").click();
      const battle = page.locator(".battle-session");
      const items = battle.getByRole("button", { name: "道具", exact: true });
      await expect(items).toBeVisible();
      const box = (await items.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
      await items.click();
      const options = dialog(page, "戰鬥道具");
      await expect(options.getByText("提神飲料")).toHaveCount(0);
      await capture(page, "10-battle-items");
      await options.getByRole("button", { name: "便當 × 1" }).click();
      await expect(battle).toHaveAttribute("data-round", "1");
      await expect(battle.getByRole("status")).toContainText("使用便當");
      await battle.getByRole("button", { name: /^逃脫/ }).click();
      await battle.getByRole("button", { name: "出牌" }).click();
      await battle.getByRole("button", { name: "確定" }).click();
      await expect
        .poll(async () => (await saved(page)).chenxi.economy.items.lunchbox)
        .toBe(0);
    });

    test("街區派駐交換、雙方駐守資料與過路費", async ({ page }) => {
      const plot = 1;
      const rival = 4;
      const rivalBeast = {
        id: "b21",
        owner: rivalOwner,
        species: starters[2],
        level: 5,
        xp: 0,
        invested: 0,
      };
      const house = { id: "b22", species: starters[1], level: 5, xp: 0 };
      const seed: Save = {
        ...city,
        chenxi: {
          ...city.chenxi,
          districts: {
            [plot]: { owner: "player", level: 1, invested: 20000 },
            [rival]: { owner: rivalOwner, level: 1, invested: 20000 },
          },
          economy: {
            ...city.chenxi.economy,
            beastHouse: [house],
            lots: { [rival]: rivalBeast },
          },
          beastSeq: 22,
        },
      };
      await load(page, seed);
      await jump(page, plot);
      const own = dialog(page, "派駐靈獸・晨光西町一");
      await expect(own).toContainText("目前沒有駐守靈獸");
      await capture(page, "11-station-empty");
      await own.getByRole("button", { name: /靈獸之家/ }).click();
      await by(page, "先不投資").click();
      const marker = page.locator(`.board-tile[data-tile="${plot}"]`);
      const rivalMarker = page.locator(`.board-tile[data-tile="${rival}"]`);
      await expect(marker).toHaveAttribute("data-lot-owner", "player");
      await expect(marker).toHaveAttribute("data-lot-species", house.species);
      await expect(marker).toHaveAttribute("data-lot-level", "5");
      await expect(marker).toHaveAttribute(
        "aria-description",
        /^駐守：.+ 5 級$/,
      );
      await expect(rivalMarker).toHaveAttribute("data-lot-owner", rivalOwner);
      await expect(rivalMarker).toHaveAttribute(
        "data-lot-species",
        rivalBeast.species,
      );
      await expect(rivalMarker).toHaveAttribute("data-lot-level", "5");
      await expect(page.locator(".board-tile .lot-badge")).toHaveCount(0);
      await by(page, "放棄").click();
      await expect(page.locator("#roll")).toBeEnabled();
      if (orientation === "portrait") await menu(page, "看全圖");
      await capture(page, "14-station-board");
      await jump(page, plot);
      await expect(own).toContainText("目前駐守");
      await capture(page, "13-station-owned");
      await own.getByRole("button", { name: /隊伍/ }).click();
      await by(page, "先不投資").click();
      await by(page, "放棄").click();
      await expect(marker).toHaveAttribute("data-lot-level", "1");
      expect((await saved(page)).chenxi.party[0]).toEqual(house);
      const before = (await saved(page)).cash;
      await jump(page, rival);
      await expect(activeDialog(page)).toContainText("含駐守靈獸 NT$500");
      await capture(page, "15-station-rival");
      await by(page, "確定").click();
      await expect
        .poll(async () => (await saved(page)).cash)
        .toBe(before - toll(seed, rival));
      expect(stationToll(seed, rival)).toBe(500);
      expect((await saved(page)).chenxi.economy.lots[rival]).toEqual(
        rivalBeast,
      );
    });

    test("正式遊戲沒有除錯跳格與領取按鈕", async ({ page }) => {
      await load(
        page,
        {
          ...city,
          boardTile: 2,
          chenxi: {
            ...city.chenxi,
            districts: { 4: { owner: "player", level: 1, invested: 20000 } },
          },
        },
        0,
        false,
      );
      expect(
        await page.evaluate(() => (window as DebugWindow).__chenxiJump),
      ).toBeUndefined();
      await page.locator("#roll").click();
      const station = dialog(page, "派駐靈獸・晨光西町二");
      await expect(station).toContainText("目前沒有駐守靈獸");
      await expect(station.getByRole("button")).toHaveCount(1);
      await expect(by(page, "（除錯）領取 2 隻備用靈獸")).toHaveCount(0);
      await by(page, "不換").click();
      await by(page, "放棄").click();
      await expect(page.locator("#roll")).toBeEnabled();
    });
  });
}
