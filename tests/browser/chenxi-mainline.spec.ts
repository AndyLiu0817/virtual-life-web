import { expect, test, type Page } from "@playwright/test";
import { enterChenxi } from "../../src/game/chenxi";
import { createSave, type Save } from "../../src/game/saves";

const key = "virtual-life-web:v3:slot:0";
const graduate: Save = {
  ...createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
  stage: "graduated",
  education: "university",
  ending: "universityGraduate",
  cash: 100000,
};
const city = enterChenxi(graduate);
const ready: Save = {
  ...city,
  chenxi: {
    ...city.chenxi,
    introSeen: true,
    story: { ...city.chenxi.story, shadowIntroSeen: true },
  },
};
const beast = { species: "shuoxin" as const, level: 1, xp: 0 };
const strong = {
  ...ready,
  stats: { fitness: 950, morality: 10, intellect: 500, charm: 10 },
  chenxi: { ...ready.chenxi, beast: { ...beast, level: 30 } },
};
const dialog = (page: Page) => page.locator(".board-dialog[open]");
const script = (page: Page) => page.locator(".chenxi-script[open]");
const choice = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const confirm = (page: Page) => choice(page, "確定").click();
const selectBeast = (page: Page) =>
  page.getByRole("dialog", { name: "選擇你的靈獸" });
const saved = (page: Page): Promise<Save> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);

async function openSlot(page: Page) {
  await choice(page, "繼續遊戲").click();
  await page.locator("#use-0").click();
}
async function load(page: Page, save: Save, debug = true) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(
    ({ key, save }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(save));
      Math.random = () => 0;
    },
    { key, save },
  );
  await page.goto(debug ? "/?debug=chenxi" : "/");
  await openSlot(page);
}
async function debugAction(
  page: Page,
  action: "intro" | "awaken" | "shadowTurn" | "meet" | "invite",
  dice?: number[],
  wait = false,
) {
  await expect(page.locator("#roll")).toBeEnabled();
  await page.evaluate(
    ({ action, dice, wait }) => {
      const debug = (
        window as unknown as {
          __chenxiMainline: Record<string, (dice?: number[]) => Promise<void>>;
        }
      ).__chenxiMainline;
      const pending = debug[action](dice);
      if (wait) return pending;
    },
    { action, dice, wait },
  );
}
async function showScene(page: Page, id: string, text?: string) {
  await expect(script(page)).toHaveAttribute("data-scene", id);
  if (text) await expect(script(page)).toContainText(text);
}
const skip = (page: Page) =>
  script(page).getByRole("button", { name: "跳過" }).click();
const next = (page: Page) =>
  script(page).locator(".chenxi-script-next").click();
async function rollToCard(page: Page) {
  await page.locator("#roll").click();
  await expect(page.getByRole("dialog", { name: "抽到戰鬥卡" })).toBeVisible();
  await confirm(page);
}
async function menu(page: Page) {
  await page.locator("[aria-controls=hud-menu]:visible").first().click();
}
async function finishBattle(page: Page, outcome: string) {
  const result = page.locator(".battle-result");
  await expect(result).toBeVisible({ timeout: 12000 });
  await expect(page.locator(".battle-outcome")).toHaveText(outcome);
  await result.getByRole("button", { name: "確定" }).click();
}

for (const [orientation, viewport] of [
  ["portrait", { width: 390, height: 844 }],
  ["landscape", { width: 1280, height: 720 }],
] as const) {
  test.describe(`晨曦主線 ${orientation}`, () => {
    test.use({ viewport });
    async function capture(page: Page, name: string) {
      if (!process.env.CHENXI_SCREENSHOTS) return;
      await page.screenshot({
        path: `${process.env.CHENXI_SCREENSHOTS}/mainline-${name}-${orientation}.jpg`,
        type: "jpeg",
        quality: 87,
        animations: "disabled",
      });
    }

    test("從大學進城，第三回合影登場並更新棋盤與選單", async ({ page }) => {
      await load(page, graduate);
      await choice(page, "查看結算").click();
      await choice(page, "繼續").click();
      await choice(page, "前往晨曦市").click();
      await expect(dialog(page)).toContainText("大學的日子告一段落");
      await confirm(page);
      await expect(page.locator("#roll")).toBeEnabled();
      await expect(selectBeast(page)).toHaveCount(0);
      await page.evaluate(
        ({ key }) => {
          const save = JSON.parse(localStorage.getItem(key)!);
          Object.assign(save, { turn: 2, boardTile: 4, previousTile: 3 });
          localStorage.setItem(key, JSON.stringify(save));
        },
        { key },
      );
      await page.reload();
      await openSlot(page);
      await rollToCard(page);
      await showScene(page, "shadow-intro", "你在轉角差點撞上一個人。");
      await capture(page, "01-影初登場");
      for (let i = 0; i < 6; i++) await next(page);
      await expect(page.locator(".board-rival")).toHaveAttribute(
        "data-tile",
        "2",
      );
      await expect(page.locator("#notice")).toHaveText("影領了薪水。");
      await expect(page.locator("#dice-total")).toHaveText("影擲出 2 點");
      await capture(page, "02-影棋子與回合摘要");
      await menu(page);
      await expect(page.locator("#hud-menu")).toContainText(
        "影：現金 NT$42,000・街區 0 塊・靈獸格 0 塊",
      );
      await capture(page, "03-影選單");
    });

    test("未覺醒踩平常戰格只出現旁白", async ({ page }) => {
      await load(page, { ...ready, boardTile: 6 }, false);
      await page.locator("#roll").click();
      await expect(dialog(page)).toContainText(
        "巷口好像有人在吵架，你繞路走了。",
      );
      await expect(page.locator(".battle-session")).toHaveCount(0);
      await capture(page, "04-繞路");
      await confirm(page);
    });

    test("第十五回合先選靈獸，再存警察選擇", async ({ page }) => {
      await load(page, { ...ready, turn: 14, boardTile: 4 });
      await rollToCard(page);
      await showScene(page, "awaken-market");
      await next(page);
      await next(page);
      await expect(script(page)).toContainText("真的再寬限幾天就好。");
      await capture(page, "05-夜市");
      await skip(page);
      await expect(selectBeast(page)).toBeVisible();
      await capture(page, "06-主力靈獸");
      await page.getByRole("button", { name: /^爍芯/ }).click();
      await showScene(page, "awaken-beast", "你伸手。");
      await next(page);
      await expect(script(page)).toContainText("爍芯就這樣出現了。");
      for (let i = 0; i < 17; i++) await next(page);
      await expect(script(page)).toContainText("……終於醒了。");
      await capture(page, "07-終於醒了");
      await skip(page);
      await showScene(page, "awaken-bookstore", "一間舊書店，燈只亮了一半。");
      await capture(page, "08-舊書店");
      await skip(page);
      await showScene(page, "police-ask");
      await skip(page);
      await page.keyboard.press("Escape");
      await expect(dialog(page)).toBeVisible();
      await capture(page, "09-警察選擇");
      await choice(page, "把他們交給警察").click();
      await showScene(page, "police-yes");
      await skip(page);
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          turn: 15,
          chenxi: {
            story: { awakened: true, policeChoice: "police" },
            beast,
          },
        });
      await page.reload();
      await openSlot(page);
      await expect(page.locator("#roll")).toBeEnabled();
      await expect(script(page)).toHaveCount(0);
    });

    test("舊存檔補播覺醒並沿用已選的主力", async ({ page }) => {
      await load(page, {
        ...ready,
        turn: 20,
        boardTile: 4,
        chenxi: { ...ready.chenxi, beast },
      });
      await rollToCard(page);
      await showScene(page, "awaken-market");
      await skip(page);
      await showScene(page, "awaken-beast");
      await expect(selectBeast(page)).toHaveCount(0);
      for (const id of ["awaken-bookstore", "police-ask"]) {
        await skip(page);
        await showScene(page, id);
      }
      await skip(page);
      await choice(page, "不交給警察").click();
      await showScene(page, "police-no");
      await skip(page);
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          chenxi: { story: { awakened: true, policeChoice: "release" }, beast },
        });
    });

    test("初次對決顯示墨環，勝利後掉落線索", async ({ page }) => {
      await load(page, strong);
      await menu(page);
      await choice(page, "滿手牌").click();
      await debugAction(page, "meet");
      await showScene(page, "duel-reveal", "靠近一點看看。");
      await capture(page, "11-表明身分");
      await skip(page);
      await choice(page, "親自戰鬥").click();
      await expect(
        page.getByRole("dialog", { name: "閃稜・影" }),
      ).toBeVisible();
      await expect(
        page.locator('.battle-opponent[data-owner="影"] img[alt="閃稜"]'),
      ).toBeVisible();
      await capture(page, "12-墨環對決");
      await choice(page, "自動結束").click();
      await finishBattle(page, "戰鬥勝利");
      await showScene(page, "duel-win", "……哼。");
      await skip(page);
      await showScene(page, "duel-clue", "一張摺過的紙");
      await capture(page, "13-掉落線索");
      await next(page);
      await next(page);
      await next(page);
      await showScene(page, "clue1");
      await skip(page);
      await showScene(page, "visit");
      await skip(page);
      await expect
        .poll(() => saved(page))
        .toMatchObject({ chenxi: { clues: 1, shadow: { wins: 1 } } });
    });

    test("對決敗北扣款交給影", async ({ page }) => {
      await load(page, { ...ready, chenxi: { ...ready.chenxi, hp: 0 } });
      await debugAction(page, "meet");
      await showScene(page, "duel-reveal");
      await skip(page);
      await choice(page, "自動戰鬥").click();
      await finishBattle(page, "戰鬥落敗");
      await showScene(page, "duel-loss");
      await skip(page);
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          cash: ready.cash - 10000,
          chenxi: { shadow: { cash: 50000, losses: 1 } },
        });
    });

    test("邀請先於戰鬥，同格棋子錯開，拒絕後不再問", async ({ page }) => {
      await load(page, { ...strong, chenxi: { ...strong.chenxi, clues: 1 } });
      await debugAction(page, "meet");
      await showScene(page, "invite");
      await skip(page);
      await page.keyboard.press("Escape");
      await expect(dialog(page)).toBeVisible();
      await capture(page, "10-影的邀請");
      await choice(page, "拒絕").click();
      await showScene(page, "invite-refuse");
      await skip(page);
      await showScene(page, "duel-reveal");
      await expect
        .poll(() => saved(page))
        .toMatchObject({ chenxi: { story: { gangChoice: "refuse" } } });
      await skip(page);
      await choice(page, "自動戰鬥").click();
      await finishBattle(page, "戰鬥勝利");
      for (const id of ["duel-win", "duel-clue", "clue2"]) {
        await showScene(page, id);
        await skip(page);
      }
      await expect(page.locator("#roll")).toBeEnabled();
      const player = page.locator(".board-pawn");
      const rival = page.locator(".board-rival");
      await expect(player).toHaveAttribute("data-tile", "0");
      await expect(rival).toHaveAttribute("data-tile", "0");
      expect(await rival.getAttribute("transform")).not.toBe(
        await player.getAttribute("transform"),
      );
      await capture(page, "16-兩顆棋子同格");
      await debugAction(page, "meet");
      await showScene(page, "duel-open");
    });

    test("動搖的開場及第三勝台詞", async ({ page }) => {
      await load(page, strong);
      await menu(page);
      await choice(page, "影：已被打贏 2 次").click();
      await debugAction(page, "meet");
      await showScene(page, "waver-open", "又是你。");
      await skip(page);
      await choice(page, "自動戰鬥").click();
      await finishBattle(page, "戰鬥勝利");
      await showScene(page, "waver-win", "第三回了。");
      await capture(page, "14-第三回了");
    });

    test("影買街區及收過路費", async ({ page }) => {
      await load(page, {
        ...ready,
        boardTile: 2,
        chenxi: {
          ...ready.chenxi,
          shadow: { ...ready.chenxi.shadow, active: true, tile: 2 },
        },
      });
      await debugAction(page, "shadowTurn", [1, 1], true);
      await expect(
        page.locator('.board-tile[data-tile="4"] .paver-top'),
      ).toHaveAttribute("href", /chenxi-district-rival-lv1/);
      await page.locator("#roll").click();
      await expect(dialog(page)).toContainText("過路費 NT$4,000");
      await confirm(page);
      await choice(page, "放棄").click();
      await expect
        .poll(() => saved(page))
        .toMatchObject({ chenxi: { shadow: { cash: 24000 } } });
    });

    test("影強制收購玩家街區", async ({ page }) => {
      await load(page, {
        ...ready,
        chenxi: {
          ...ready.chenxi,
          districts: { 4: { owner: "player", level: 1, invested: 20000 } },
          shadow: {
            ...ready.chenxi.shadow,
            active: true,
            tile: 2,
            cash: 100000,
          },
        },
      });
      await debugAction(page, "shadowTurn", [1, 1]);
      await expect(dialog(page)).toContainText("影強制收購了晨光西町二");
      await expect(dialog(page)).toContainText("他付給你 NT$40,000。");
      await capture(page, "15-影強制收購");
      await confirm(page);
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          turn: 0,
          cash: ready.cash + 44000,
          chenxi: { districts: { 4: { owner: "shadow", level: 1 } } },
        });
    });

    test("取得第二張線索後在回合結束強制邀請", async ({ page }) => {
      await load(
        page,
        {
          ...ready,
          turn: 20,
          boardTile: 8,
          chenxi: {
            ...ready.chenxi,
            beast,
            clues: 1,
            story: { ...ready.chenxi.story, awakened: true },
          },
        },
        false,
      );
      await page.locator("#roll").click();
      await showScene(page, "clue2");
      await skip(page);
      await showScene(page, "invite");
      await skip(page);
      await choice(page, "答應加入").click();
      await showScene(page, "invite-join");
      await skip(page);
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          turn: 21,
          chenxi: { clues: 2, story: { gangChoice: "join" } },
        });
    });

    test("玩家先與影對決，再處理落點", async ({ page }) => {
      await load(
        page,
        {
          ...strong,
          boardTile: 4,
          chenxi: {
            ...strong.chenxi,
            story: { ...strong.chenxi.story, awakened: true },
            shadow: { ...strong.chenxi.shadow, active: true, tile: 6 },
          },
        },
        false,
      );
      await page.locator("#roll").click();
      await showScene(page, "duel-reveal");
      await skip(page);
      await choice(page, "自動戰鬥").click();
      await finishBattle(page, "戰鬥勝利");
      for (const id of ["duel-win", "duel-clue", "clue1", "visit"]) {
        await showScene(page, id);
        await skip(page);
      }
      await expect(
        page.getByRole("dialog", { name: "抽到戰鬥卡" }),
      ).toBeVisible();
      await confirm(page);
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          turn: 1,
          chenxi: { clues: 1, shadow: { duels: 1, lastDuelTurn: 1 } },
        });
    });

    test("正式網址沒有除錯按鈕或接口", async ({ page }) => {
      await load(page, ready, false);
      expect(await page.evaluate(() => "__chenxiMainline" in window)).toBe(
        false,
      );
      await expect(page.locator("[data-chenxi-debug]")).toHaveCount(0);
    });
  });
}
