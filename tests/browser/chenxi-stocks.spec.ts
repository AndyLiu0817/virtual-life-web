import { experiencedCity } from "./tutorial-fixtures";
import { dismissQuestBoard } from "./polish-fixtures";
import { testBeast } from "../beast-fixtures";
import { expect, test, type Page } from "@playwright/test";
import { stocks } from "../../src/data/chenxi-stocks";
import { createSave, type Save } from "../../src/game/saves";

test.describe.configure({ mode: "parallel" });

const key = "virtual-life-web:v3:slot:0";
const stockButton = (page: Page) => page.locator("#chenxi-stocks");
const roll = (page: Page) => page.locator("#roll");
const boardPrompt = (page: Page) => page.locator(".board-dialog[open]");
const panel = (page: Page) => page.getByRole("dialog", { name: "晨曦股市" });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const saved = (page: Page): Promise<Save> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);

function city(awakened = true) {
  const save = experiencedCity({
    ...createSave({
      name: "小晴",
      gender: "girl",
      birthday: { month: 5, day: 13 },
      bloodType: "A",
    }),
    cash: 30_000,
  });
  save.turn = awakened ? 15 : 3;
  Object.assign(save.chenxi, {
    introSeen: true,
    beast: { id: "b1", species: "shuoxin", level: 1, xp: 0 },
    party: [testBeast()],
    beastSeq: 1,
  });
  Object.assign(save.chenxi.story, { awakened, shadowIntroSeen: true });
  save.chenxi.stocks.lastTickTurn = awakened ? 15 : null;
  return save;
}

async function openSlot(page: Page) {
  const continueButton = page.locator("#continue");
  await expect(continueButton).toBeEnabled();
  await continueButton.click();
  await page.locator("#use-0").click();
  await expect(roll(page)).toBeEnabled();
}

async function load(page: Page, save: Save) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(
    ({ key, save }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(save));
      Math.random = () => 0;
    },
    { key, save },
  );
  await page.goto("/");
  await openSlot(page);
}

async function openMenu(page: Page) {
  const trigger = page.locator("[aria-controls=hud-menu]:visible").first();
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
}

async function openStocks(page: Page) {
  await openMenu(page);
  await stockButton(page).click();
  await expect(panel(page)).toBeVisible();
  await expect(stockButton(page)).toBeDisabled();
}

async function closeStocks(page: Page) {
  await panel(page).getByRole("button", { name: "關閉" }).click();
  await expect(panel(page)).toBeHidden();
  await expect(roll(page)).toBeEnabled();
}

function expectCash(page: Page, cash: number) {
  return expect(panel(page).locator(".chenxi-stk-cash")).toHaveText(
    `現金 NT$${cash.toLocaleString("zh-TW")}`,
  );
}

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
  { width: 360, height: 780 },
]) {
  const size = `${viewport.width}x${viewport.height}`;
  test.describe(`晨曦股市 ${size}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 700 });

    async function capture(page: Page, kind: string) {
      const folder = process.env.CHENXI_STOCK_SCREENSHOTS;
      if (!folder) return;
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          Array.from(
            document.querySelectorAll<HTMLImageElement>("dialog[open] img"),
            (img) => img.decode().catch(() => {}),
          ),
        );
      });
      await page.screenshot({
        path: `${folder}/${kind}-${size}.png`,
        animations: "disabled",
      });
    }

    test("覺醒前隱藏股市，覺醒後可辨認兩種大股東及無圖示退路", async ({
      page,
    }) => {
      await load(page, city(false));
      await openMenu(page);
      await expect(stockButton(page)).toHaveAttribute("hidden", "");
      await expect(stockButton(page)).toBeHidden();
      await capture(page, "locked");

      const awake = city();
      awake.chenxi.stocks.market.chenguang.player = 510;
      awake.chenxi.stocks.market.shuxiang.shadow = 510;
      await page.evaluate(
        ({ key, awake }) => localStorage.setItem(key, JSON.stringify(awake)),
        { key, awake },
      );
      await page.reload();
      await openSlot(page);
      await openStocks(page);
      await expect(
        panel(page).getByText("你是大股東", { exact: true }),
      ).toHaveCount(1);
      await expect(
        panel(page).getByText("影是大股東", { exact: true }),
      ).toHaveCount(1);
      await expect(
        panel(page).getByText("這一區的過路費，10% 歸大股東", { exact: true }),
      ).toHaveCount(2);
      await capture(page, "majority");

      // Use a fresh document with routing enabled so the original image cache cannot mask the error.
      await page.route(
        (url) =>
          /\/stock_.*\.webp$/.test(url.pathname) &&
          !url.searchParams.has("import"),
        (route) => route.abort(),
      );
      await page.reload();
      await openSlot(page);
      await openStocks(page);
      await expect(panel(page).locator(".chenxi-stock-icon")).toHaveCount(0);
      await expect(
        panel(page).getByRole("heading", { name: "晨光西町" }),
      ).toBeVisible();
      await capture(page, "fallback");
      await button(page, "賣出 晨光西町 10 股").click();
      await expectCash(page, 30_990);
    });

    test("五股排版、買賣上限、焦點與存檔往返", async ({ page }) => {
      const save = city();
      Object.assign(save.chenxi.stocks.market.shuxiang, {
        price: 120,
        previousClose: 110,
        history: [100, 110, 120],
      });
      Object.assign(save.chenxi.stocks.market.laogang, {
        price: 80,
        previousClose: 100,
        history: [100, 80],
      });
      await load(page, save);
      await openStocks(page);
      const list = panel(page).getByRole("region", { name: "股票清單" });
      const rows = list.locator("article");
      await expect(rows).toHaveCount(5);
      for (const [{ name }, index] of stocks.map(
        (stock, index) => [stock, index] as const,
      )) {
        const row = rows.nth(index);
        await expect(row.getByRole("heading", { name })).toBeVisible();
        await expect(row.locator(".chenxi-stk-quote")).toContainText(
          index === 1
            ? "NT$120 ▲9.1%"
            : index === 2
              ? "NT$80 ▼20.0%"
              : "NT$100 －",
        );
        await expect(
          row.getByRole("img", { name: new RegExp(`${name}近 .*回股價走勢`) }),
        ).toBeVisible();
        await expect(row).toContainText("股池剩餘 1000 股");
        await expect(row).toContainText("影 0 股");
        await expect(row).toContainText("你 0 股（市值 NT$0）");
      }
      const layout = await list.evaluate(async (list) => {
        const dialog = list.closest("dialog")!;
        const images = Array.from(
          list.querySelectorAll<HTMLImageElement>("img"),
        );
        await Promise.all(images.map((img) => img.decode()));
        return {
          icons: images.map((img) => [img.width, img.height, img.naturalWidth]),
          overflows: [
            dialog,
            list,
            ...list.querySelectorAll("article, article p, button, h3"),
          ]
            .filter((node) => node.scrollWidth > node.clientWidth)
            .map((node) => node.className || node.textContent),
          buttons: Array.from(list.querySelectorAll("button"), (el) => [
            el.offsetWidth,
            el.offsetHeight,
          ]),
          listScroll: list.scrollHeight - list.clientHeight,
        };
      });
      expect(layout.icons).toEqual(Array(5).fill([48, 48, 256]));
      expect(layout.overflows).toEqual([]);
      expect(layout.buttons).toHaveLength(30);
      expect(layout.buttons.every(([w, h]) => w >= 44 && h >= 44)).toBe(true);
      if (viewport.width === 1280) expect(layout.listScroll).toBe(0);
      else expect(layout.listScroll).toBeGreaterThan(0);
      await capture(page, "panel");
      await list.evaluate((node) => {
        node.scrollTop = node.scrollHeight;
      });
      await panel(page)
        .getByRole("button", { name: "關閉" })
        .click({ trial: true });
      await expect(panel(page).locator(".chenxi-stk-cash")).toBeInViewport();
      await button(page, "買進 天星商圈 10 股").click({ trial: true });
      await capture(page, "panel-scrolled");

      const buyTen = button(page, "買進 晨光西町 10 股");
      await buyTen.click();
      await expect(buyTen).toBeFocused();
      await expectCash(page, 28_990);
      await expect(page.locator(".hud-cash .hud-value")).toContainText(
        "28,990",
      );
      await expect(rows.first()).toContainText("你 10 股（市值 NT$1,000）");
      await expect(rows.first()).toContainText("本回合淨買賣 ＋10 股");
      await capture(page, "after-buy");

      await button(page, "買進 晨光西町 100 股").click();
      await expectCash(page, 18_890);
      await button(page, "最多買進 晨光西町").click();
      await expect(list).toBeFocused();
      await expectCash(page, 710);
      await expect(rows.first()).toContainText("你 290 股");
      await expect(buyTen).toBeDisabled();
      await expect(button(page, "買進 晨光西町 100 股")).toBeDisabled();
      await expect(button(page, "最多買進 晨光西町")).toBeDisabled();
      await button(page, "賣出 晨光西町 10 股").click();
      await expectCash(page, 1700);
      await button(page, "賣出 晨光西町 100 股").click();
      await expectCash(page, 11_600);
      await button(page, "全賣 晨光西町").click();
      await expectCash(page, 29_420);
      await expect(rows.first()).toContainText("本回合淨買賣 0 股");
      await buyTen.click();
      await expectCash(page, 28_410);
      await closeStocks(page);
      expect((await saved(page)).turn).toBe(15);
      await openStocks(page);
      await expectCash(page, 28_410);
      await closeStocks(page);
      await page.reload();
      await openSlot(page);
      await openStocks(page);
      await expectCash(page, 28_410);
      await expect(rows.first()).toContainText("你 10 股");
      expect((await saved(page)).turn).toBe(15);
    });

    test("真實骰到事件格觸發人生無常，移動和提示期間鎖定按鈕", async ({
      page,
    }) => {
      const save = city();
      save.boardTile = 1;
      save.previousTile = 0;
      await load(page, save);
      await page.evaluate(() => {
        const rolls = [0, 0, 0.9, 0.4, 0.5, 0];
        Math.random = () => rolls.shift() ?? 0;
      });
      await roll(page).click();
      await expect(stockButton(page)).toBeDisabled();
      const event = page.locator(".event-dialog[open]");
      await expect(event).toContainText("人生無常");
      await expect(event).toContainText("晨光西町股價 NT$100 → NT$120");
      await expect(stockButton(page)).toBeDisabled();
      expect((await saved(page)).chenxi.stocks.market.chenguang.price).toBe(
        120,
      );
      await capture(page, "news");
      await button(page, "確定").click();
      await dismissQuestBoard(page);
      await expect(roll(page)).toBeEnabled();
      expect((await saved(page)).chenxi.stocks.market.chenguang).toMatchObject({
        price: 108,
        previousClose: 120,
        history: [100, 108],
      });
      expect((await saved(page)).chenxi.stocks.lastTickTurn).toBe(16);
      await openStocks(page);
      await expect(panel(page).locator("[data-stock=chenguang]")).toContainText(
        "▼10.0%",
      );
    });

    test("走進影的街區時先賣股再付過路費", async ({ page }) => {
      const save = city();
      save.boardTile = 2;
      save.previousTile = 1;
      save.cash = 100;
      save.chenxi.districts[4] = {
        owner: "shadow",
        level: 1,
        invested: 20_000,
      };
      save.chenxi.stocks.market.chenguang.player = 70;
      await load(page, save);
      await roll(page).click();
      await expect(boardPrompt(page)).toContainText("過路費 NT$4,000");
      await expect(stockButton(page)).toBeDisabled();
      await button(page, "確定").click();
      await expect(boardPrompt(page)).toContainText(
        "已先賣出 晨光西町股票 40 股（共 NT$3,960）",
      );
      await expect(page.locator(".hud-cash .hud-value")).toContainText("60");
      expect((await saved(page)).chenxi.shadow.cash).toBe(
        save.chenxi.shadow.cash + 4000,
      );
      await button(page, "確定").click();
      await expect(roll(page)).toBeEnabled();
      await openStocks(page);
      await expectCash(page, 60);
      await expect(panel(page).locator("[data-stock=chenguang]")).toContainText(
        "你 30 股",
      );
      expect((await saved(page)).chenxi.debt).toBe(0);
    });
  });
}
