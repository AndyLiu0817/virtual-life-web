import { expect, test, type Locator, type Page } from "@playwright/test";
import type { GuardianSpec } from "../../src/game/chenxi-guardians";
import {
  button,
  capture,
  cityParty,
  dialog,
  load,
  result,
  roll,
  saved,
} from "./chenxi-beasts-party-fixtures";
import {
  jumpPolishTile,
  noHorizontalOverflow,
  polishCapture,
  polishViewports,
} from "./polish-fixtures";

const district = "晨光西町一";
const tile = 1;
const challenge = "挑戰守衛靈獸";
const victory = "擊敗守衛靈獸！";
const purchase = (page: Page) => page.locator(".board-dialog[open]");
const guardian = { species: "qinglv", level: 3 } as const;

test.describe.configure({ mode: "parallel" });

function scenario(levels = [30]) {
  const save = cityParty(levels);
  save.chenxi.story.awakened = true;
  return save;
}

async function visit(page: Page, spec: GuardianSpec = guardian) {
  await page.evaluate((spec) => {
    const debug = window as unknown as {
      __chenxiBeasts: { setGuardian(spec: GuardianSpec | null): void };
    };
    debug.__chenxiBeasts.setGuardian(spec);
  }, spec);
  await jumpPolishTile(page, tile);
}

async function start(page: Page, mode: "親自戰鬥" | "自動戰鬥") {
  await button(dialog(page, district), challenge).click();
  await button(page, mode).click();
}

async function fits(page: Page, surface: Locator, shot?: string) {
  await noHorizontalOverflow(surface);
  await expect(surface).toBeInViewport({ ratio: 1 });
  for (const image of await surface.locator("img").all()) {
    await expect(image).toBeVisible();
    await expect
      .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
  }
  if (shot && test.info().repeatEachIndex === 0)
    await polishCapture(page, shot);
}

async function won(page: Page, size: number, screenshot = true) {
  await start(page, "自動戰鬥");
  await expect(result(page)).toContainText("勝利");
  const state = await saved(page);
  expect(state.chenxi.clearedGuardians).toEqual([tile]);
  expect(state.chenxi.districts[tile]).toBeUndefined();
  const members =
    size === 5 ? state.chenxi.economy.beastHouse : state.chenxi.party;
  expect(members.at(-1)).toMatchObject(guardian);
  expect(state.chenxi.party).toHaveLength(Math.min(size + 1, 5));
  await button(result(page), "確定").click();
  const confirmation = dialog(page, victory);
  await expect(confirmation).toContainText(
    size === 5
      ? "隊伍已滿（5/5），青縷 Lv3 已送往靈獸之家。"
      : "青縷 Lv3 加入了隊伍（2/5）。",
  );
  await expect(capture(page)).toHaveCount(0);
  await expect(confirmation.getByRole("img", { name: "青縷" })).toBeVisible();
  await fits(
    page,
    confirmation,
    screenshot ? (size === 5 ? "victory-house" : "victory-party") : undefined,
  );
  await button(confirmation, "確定").click();
}

for (const viewport of polishViewports) {
  test.describe(`${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, hasTouch: viewport.width < viewport.height });
    let errors: string[];

    test.beforeEach(({ page }) => {
      errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (message.type() !== "error") return;
        const url = message.location().url;
        // Chromium automatically requests a favicon, which the app does not provide.
        if (url.endsWith("/favicon.ico") && message.text().includes("404"))
          return;
        errors.push(`${url} ${message.text()}`);
      });
    });

    test.afterEach(() => expect(errors).toEqual([]));

    test("覺醒前直接購買", async ({ page }) => {
      await load(page, cityParty());
      await jumpPolishTile(page, tile);
      await expect(button(purchase(page), "買下")).toBeVisible();
      await expect(button(page, challenge)).toHaveCount(0);
      await fits(page, purchase(page));
    });

    test("挑戰窗顯示守衛資料，拒絕後保留守衛並重新抽選", async ({ page }) => {
      await load(page, scenario());
      await visit(page, { species: "dieyin", level: 3 });
      const prompt = dialog(page, district);
      await expect(prompt.getByRole("heading")).toHaveText(district);
      await expect(prompt).toContainText("購買需要 NT$20,000");
      await expect(prompt.getByRole("img", { name: "疊蔭" })).toBeVisible();
      await expect(prompt).toContainText("疊蔭 Lv3");
      await expect(prompt.locator(".beast-card-element")).toHaveText("木");
      await expect(prompt).toContainText(
        "打贏後有機會收服守護靈獸，並可免費佔領或購買這塊街區。",
      );
      await expect(button(prompt, challenge)).toBeInViewport({ ratio: 1 });
      await expect(button(prompt, "先不挑戰")).toBeInViewport({ ratio: 1 });
      await fits(page, prompt, "challenge");
      await button(prompt, "先不挑戰").click();
      await expect(roll(page)).toBeEnabled();
      await expect(button(page, "買下")).toHaveCount(0);
      const { chenxi } = await saved(page);
      expect(chenxi.districts[tile]).toBeUndefined();
      expect(chenxi.clearedGuardians).toEqual([]);
      expect(chenxi.party).toHaveLength(1);
      await jumpPolishTile(page, tile);
      await expect(prompt).toContainText("青縷 Lv1");
    });

    test("勝利後守衛入隊並可買下街區", async ({ page }) => {
      await load(page, scenario());
      await visit(page);
      await won(page, 1);
      await fits(page, purchase(page), "purchase");
      await button(purchase(page), "花錢買下").click();
      await button(purchase(page), "買下").click();
      await expect(purchase(page)).toContainText(`買下完成・${district}`);
      await button(purchase(page), "確定").click();
      await button(dialog(page, `派駐靈獸・${district}`), "不換").click();
      await expect(roll(page)).toBeEnabled();
      const { chenxi } = await saved(page);
      expect(chenxi.districts[tile]).toEqual({
        owner: "player",
        level: 1,
        invested: 20000,
      });
      expect(chenxi.clearedGuardians).toEqual([tile]);
    });

    test("滿隊時送往靈獸之家，放棄購地後仍記錄清除", async ({ page }) => {
      await load(page, scenario([30, 30, 30, 30, 30]));
      await visit(page);
      await won(page, 5);
      await button(purchase(page), "放棄").click();
      await expect(roll(page)).toBeEnabled();
      const { chenxi } = await saved(page);
      expect(chenxi.districts[tile]).toBeUndefined();
      expect(chenxi.clearedGuardians).toEqual([tile]);
      await jumpPolishTile(page, tile);
      await expect(button(purchase(page), "花錢買下")).toBeVisible();
      await expect(button(page, challenge)).toHaveCount(0);
      await fits(page, purchase(page), "cleared-revisit");
      expect((await saved(page)).chenxi.economy.beastHouse).toHaveLength(1);
    });

    test("勝利時現金不足仍收服並記錄清除", async ({ page }) => {
      const save = scenario();
      save.cash = 0;
      await load(page, save);
      await visit(page);
      await won(page, 1, false);
      await expect(button(purchase(page), "免費佔領並派駐靈獸")).toBeVisible();
      await button(purchase(page), "放棄").click();
      await jumpPolishTile(page, tile);
      await expect(button(purchase(page), "免費佔領並派駐靈獸")).toBeVisible();
      await expect(button(page, challenge)).toHaveCount(0);
    });

    for (const escape of [false, true]) {
      test(
        escape ? "用逃脫卡撤退並保留守衛" : "敗北後保留守衛",
        async ({ page }) => {
          const save = scenario([1]);
          save.chenxi.hp = 1;
          save.chenxi.hand = ["wall", "escape"];
          await load(page, save);
          await visit(page, { species: "dieyin", level: 30 });
          await start(page, escape ? "親自戰鬥" : "自動戰鬥");
          if (escape) {
            await page.getByRole("button", { name: /^逃脫・/ }).click();
            await button(page, "出牌").click();
          }
          await expect(result(page)).toHaveAccessibleName(
            escape ? "成功撤退結算" : "戰鬥落敗結算",
          );
          await button(result(page), "確定").click();
          await expect(roll(page)).toBeEnabled();
          await expect(dialog(page, victory)).toHaveCount(0);
          await expect(capture(page)).toHaveCount(0);
          await expect(button(page, "買下")).toHaveCount(0);
          const after = await saved(page);
          expect(after.cash).toBe(save.cash * (escape ? 1 : 0.9));
          expect(after.chenxi.clearedGuardians).toEqual([]);
          expect(after.chenxi.party).toEqual(save.chenxi.party);
          expect(after.chenxi.economy.beastHouse).toEqual([]);
          expect(after.chenxi.districts[tile]).toBeUndefined();
          await jumpPolishTile(page, tile);
          await expect(button(dialog(page, district), challenge)).toBeVisible();
        },
      );
    }
  });
}
