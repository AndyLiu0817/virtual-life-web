import { expect, test, type Page } from "@playwright/test";
import { confirmStarterCards, dismissQuestBoard } from "./polish-fixtures";
import { detourLines } from "../../src/data/chenxi-mainline";
import { experiencedCity } from "./tutorial-fixtures";
import { createSave, type Save } from "../../src/game/saves";

import { openFatherLetter } from "./chenxi-story-fixtures";
import { expectFatherClueCg } from "./father-clue-fixtures";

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
const city = experiencedCity(graduate);
const ready: Save = {
  ...city,
  chenxi: {
    ...city.chenxi,
    introSeen: true,
    story: { ...city.chenxi.story, shadowIntroSeen: true },
  },
};
const beast = { id: "b1", species: "shuoxin" as const, level: 1, xp: 0 };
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
  const continueButton = page.locator("#continue");
  await expect(continueButton).toBeEnabled();
  await continueButton.click();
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
  if (/^clue[1-3]$/.test(id))
    await expectFatherClueCg(
      script(page),
      id,
      "female",
      await page.evaluate(() => matchMedia("(orientation: portrait)").matches),
    );
}
const skip = async (page: Page) => {
  await script(page).getByRole("button", { name: "跳過" }).click();
  await dismissQuestBoard(page);
};
const next = (page: Page) =>
  script(page).locator(".chenxi-script-next").click();
const portrait = (page: Page) =>
  script(page).locator(".chenxi-script-portrait");
async function expectPortrait(page: Page, expression: string) {
  const img = portrait(page);
  await expect(img).toHaveAttribute(
    "src",
    new RegExp(`shadow-${expression}\\.webp$`),
  );
  await expect(img).toBeVisible();
  await img.evaluate((node: HTMLImageElement) => node.decode());
  await expect(img).toHaveCSS("pointer-events", "none");
  await expect(img).toHaveAttribute("data-side", "left");
  await expect(img).toBeInViewport({ ratio: 1 });
  const portraitBox = (await img.boundingBox())!;
  const dialogueBox = (await nextButton(page).boundingBox())!;
  const skipBox = (await script(page)
    .getByRole("button", { name: "跳過" })
    .boundingBox())!;
  expect(portraitBox.y).toBeGreaterThanOrEqual(skipBox.y + skipBox.height);
  expect(portraitBox.y + portraitBox.height).toBeCloseTo(
    page.viewportSize()!.height,
    0,
  );
  expect(portraitBox.y).toBeLessThan(dialogueBox.y);
  await nextButton(page).click({ trial: true });
  await script(page)
    .getByRole("button", { name: "跳過" })
    .click({ trial: true });
}
const nextButton = (page: Page) => script(page).locator(".chenxi-script-next");
async function rollToCard(page: Page) {
  await page.locator("#roll").click();
  await expect(page.getByRole("dialog", { name: "抽到戰鬥卡" })).toBeVisible();
  await confirm(page);
}
async function menu(page: Page) {
  await page.locator("[aria-controls=hud-menu]:visible").first().click();
}
async function finishAwakening(page: Page) {
  const roll = page.locator("#roll");
  for (const id of ["awaken-beast", "awaken-bookstore", "police-ask"]) {
    await showScene(page, id);
    await expect(roll).toBeDisabled();
    await expect(selectBeast(page)).toHaveCount(0);
    await skip(page);
  }
  await expect(roll).toBeDisabled();
  await choice(page, "不交給警察").click();
  await showScene(page, "police-no");
  await expect(roll).toBeDisabled();
  await skip(page);
  await expect(roll).toBeEnabled();
}

async function finishBattle(page: Page, outcome: string) {
  const result = page.locator(".battle-result");
  await expect(result).toBeVisible({ timeout: 12000 });
  await expect(page.locator(".battle-outcome")).toHaveText(outcome);
  await result.getByRole("button", { name: "確定" }).click();
}

for (const [orientation, viewport] of [
  ["portrait", { width: 390, height: 844 }],
  ["landscape", { width: 1280, height: 800 }],
] as const) {
  test.describe(`晨曦主線 ${orientation}`, () => {
    test.use({ viewport });
    async function capture(page: Page, name: string, turnLabel?: string) {
      if (!process.env.CHENXI_SCREENSHOTS) return;
      await page.screenshot({
        path: `${process.env.CHENXI_SCREENSHOTS}/mainline-${name}-${orientation}.jpg`,
        type: "jpeg",
        quality: 87,
        animations: "disabled",
        // 劇情以全螢幕蓋住 HUD，相片附上此刻 HUD 的實際回合文字。
        style: turnLabel
          ? `.chenxi-script::after {
              content: ${JSON.stringify(turnLabel)};
              position: absolute;
              top: 1rem;
              left: 1rem;
              padding: .4rem .7rem;
              border-radius: .4rem;
              background: #181522;
              color: white;
            }`
          : undefined,
      });
    }

    test("從大學進城，第三回合影登場並更新棋盤與選單", async ({ page }) => {
      await load(page, graduate);
      await choice(page, "查看結算").click();
      await choice(page, "繼續").click();
      await choice(page, "前往晨曦市").click();
      await confirmStarterCards(page);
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
      await next(page);
      await next(page);
      await expectPortrait(page, "mock");
      await shadowCapture(page, "07-mock");
      await next(page);
      await expect(script(page)).toContainText("你回頭。人已經走遠了。");
      await expectPortrait(page, "mock");
      await shadowCapture(page, "09-portrait-retained");
      for (let i = 0; i < 3; i++) await next(page);
      await expect(page.locator(".board-rival")).toHaveAttribute(
        "data-tile",
        "2",
      );
      await expect(page.locator("#notice")).toHaveText("影領了薪水。");
      await expect(page.locator("#dice-total")).toHaveText("影擲出 2 點");
      await capture(page, "02-影棋子與回合摘要");
      await menu(page);
      await expect(page.locator("#hud-menu")).toContainText(
        "影：現金 NT$46,000・街區 0 塊・駐守靈獸 0 隻",
      );
      await capture(page, "03-影選單");
    });

    test("未覺醒踩平常戰格只出現旁白", async ({ page }) => {
      await load(page, { ...ready, turn: 2, boardTile: 6 }, false);
      await page.locator("#roll").click();
      await expect(dialog(page)).toContainText(
        new RegExp(detourLines.join("|")),
      );
      await expect(page.locator(".battle-session")).toHaveCount(0);
      await capture(page, "04-繞路");
      await confirm(page);
    });

    test("第 4 回合開始時仍未覺醒，靈獸選單為空且股市隱藏", async ({
      page,
    }) => {
      await load(page, { ...ready, turn: 2, boardTile: 4 }, false);
      await rollToCard(page);
      await expect(page.locator("#roll")).toBeEnabled();
      await expect(page.locator(".hud-turn dd")).toHaveText("第 4 ／ 60 回");
      await expect(script(page)).toHaveCount(0);
      await expect(selectBeast(page)).toHaveCount(0);
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          turn: 3,
          chenxi: { beast: null, story: { awakened: false } },
        });
      await menu(page);
      await expect(page.locator("#chenxi-stocks")).toBeHidden();
      await choice(page, "靈獸").click();
      await expect(
        page.getByRole("dialog", { name: "靈獸", exact: true }),
      ).toContainText("還沒有靈獸");
    });

    test("第五回合開始先播覺醒、選靈獸，再存警察選擇", async ({ page }) => {
      await load(page, {
        ...ready,
        turn: 3,
        boardTile: 4,
        chenxi: {
          ...ready.chenxi,
          shadow: { ...ready.chenxi.shadow, active: true },
        },
      });
      const roll = page.locator("#roll");
      const turnLabel = page.locator(".hud-turn dd");
      await rollToCard(page);
      await showScene(
        page,
        "awaken-market",
        "星光夜市的人很多，烤肉煙一路飄到巷口。",
      );
      await expect(roll).toBeDisabled();
      await expect(turnLabel).toHaveText("第 5 ／ 60 回");
      await expect.poll(async () => (await saved(page)).turn).toBe(4);
      await capture(page, "05-夜市首句", await turnLabel.innerText());
      await next(page);
      await next(page);
      await expect(script(page)).toContainText("真的再寬限幾天就好。");
      await capture(page, "05-夜市");
      await skip(page);
      await expect(selectBeast(page)).toBeVisible();
      await expect(roll).toBeDisabled();
      await page.keyboard.press("Escape");
      await expect(selectBeast(page)).toBeVisible();
      await capture(page, "06-主力靈獸");
      await page.getByRole("button", { name: /^爍芯/ }).click();
      await showScene(page, "awaken-beast", "你伸手。");
      await expect(roll).toBeDisabled();
      await next(page);
      await expect(script(page)).toContainText("爍芯就這樣出現了。");
      for (let i = 0; i < 17; i++) await next(page);
      await expect(script(page)).toContainText("……終於醒了。");
      await expect(script(page).locator(".chenxi-script-speaker")).toHaveText(
        "影",
      );
      await expect(script(page).locator('img[src*="shadow-calm"]')).toHaveCount(
        0,
      );
      await capture(page, "07-終於醒了");
      await skip(page);
      await showScene(page, "awaken-bookstore", "一間舊書店，燈只亮了一半。");
      await expect(roll).toBeDisabled();
      await capture(page, "08-舊書店");
      await skip(page);
      await showScene(page, "police-ask");
      await expect(roll).toBeDisabled();
      await skip(page);
      await page.keyboard.press("Escape");
      await expect(dialog(page)).toBeVisible();
      await expect(roll).toBeDisabled();
      await capture(page, "09-警察選擇");
      await choice(page, "把他們交給警察").click();
      await showScene(page, "police-yes");
      await expect(roll).toBeDisabled();
      await skip(page);
      await expect(roll).toBeEnabled();
      await expect(turnLabel).toHaveText("第 5 ／ 60 回");
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          turn: 4,
          chenxi: {
            story: { awakened: true, policeChoice: "police" },
            beast,
          },
        });
      await expect(page.locator(".board-rival")).toHaveAttribute(
        "aria-label",
        "影（覺醒）",
      );
      await menu(page);
      await expect(choice(page, "股市")).toBeVisible();
      await capture(page, "10-覺醒後棋盤");
      await page.reload();
      await openSlot(page);
      await expect(page.locator("#roll")).toBeEnabled();
      await expect(script(page)).toHaveCount(0);
    });

    test("第 5 回合存檔載入後在擲骰前補播覺醒", async ({ page }) => {
      await load(page, { ...ready, turn: 4 }, false);
      const roll = page.locator("#roll");
      await showScene(page, "awaken-market");
      await expect(roll).toBeDisabled();
      await skip(page);
      await expect(selectBeast(page)).toBeVisible();
      await expect(roll).toBeDisabled();
      await page.getByRole("button", { name: /^爍芯/ }).click();
      await finishAwakening(page);
      await expect(roll).toBeEnabled();
      expect(await saved(page)).toMatchObject({
        turn: 4,
        chenxi: { beast, story: { awakened: true, policeChoice: "release" } },
      });
    });

    test("舊存檔跳過門檻時先補播影登場，再補播覺醒", async ({ page }) => {
      await load(
        page,
        {
          ...ready,
          turn: 10,
          chenxi: { ...ready.chenxi, story: city.chenxi.story },
        },
        false,
      );
      await showScene(page, "shadow-intro");
      await expect(page.locator("#roll")).toBeDisabled();
      await skip(page);
      await showScene(page, "awaken-market");
      expect(await saved(page)).toMatchObject({
        turn: 10,
        chenxi: { story: { shadowIntroSeen: true, awakened: false } },
      });
      await expect(page.locator("#roll")).toBeDisabled();
    });

    test("舊存檔補播覺醒並沿用已選的主力", async ({ page }) => {
      await load(page, {
        ...ready,
        turn: 20,
        boardTile: 4,
        chenxi: { ...ready.chenxi, beast },
      });
      await showScene(page, "awaken-market");
      await skip(page);
      await finishAwakening(page);
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          turn: 20,
          chenxi: { story: { awakened: true, policeChoice: "release" }, beast },
        });
      await expect(page.locator("#roll")).toBeEnabled();
    });

    test("第 5 回合已覺醒的存檔載入、擲骰與再載入都不重播", async ({
      page,
    }) => {
      await load(
        page,
        {
          ...ready,
          turn: 4,
          boardTile: 4,
          chenxi: {
            ...ready.chenxi,
            beast,
            story: { ...ready.chenxi.story, awakened: true },
          },
        },
        false,
      );
      const roll = page.locator("#roll");
      await expect(roll).toBeEnabled();
      await expect(script(page)).toHaveCount(0);
      await rollToCard(page);
      await expect(roll).toBeEnabled();
      await expect(script(page)).toHaveCount(0);
      expect((await saved(page)).turn).toBe(5);
      await page.reload();
      await openSlot(page);
      await expect(roll).toBeEnabled();
      await expect(script(page)).toHaveCount(0);
    });

    test("選完靈獸中斷，讀檔補播並保留唯一一隻靈獸", async ({ page }) => {
      await load(page, { ...ready, turn: 4 }, false);
      await showScene(page, "awaken-market");
      await skip(page);
      await expect(selectBeast(page)).toBeVisible();
      await page.getByRole("button", { name: /^爍芯/ }).click();
      await showScene(page, "awaken-beast");
      const before = await saved(page);
      expect(before.chenxi.story.awakened).toBe(false);
      expect(before.chenxi.party).toEqual([beast]);
      await page.reload();
      await openSlot(page);
      await showScene(page, "awaken-market");
      await skip(page);
      await finishAwakening(page);
      expect(await saved(page)).toMatchObject({
        turn: 4,
        chenxi: {
          beast: before.chenxi.beast,
          beastSeq: before.chenxi.beastSeq,
          story: { awakened: true, policeChoice: "release" },
        },
      });
      expect((await saved(page)).chenxi.party).toEqual(before.chenxi.party);
    });

    test("連擊中途切換影的血條與受擊立繪", async ({ page }) => {
      await load(page, ready);
      await page.evaluate(async (save) => {
        const shadowPath = "/src/game/chenxi-shadow.ts";
        const battlePath = "/src/game/battle.ts";
        const viewPath = "/src/battle-view.ts";
        const { shadowEnemy }: typeof import("../../src/game/chenxi-shadow") =
          await import(shadowPath);
        const { Battle, settleBattle }: typeof import("../../src/game/battle") =
          await import(battlePath);
        const { playBattle }: typeof import("../../src/battle-view") =
          await import(viewPath);
        save.chenxi.beast = null;
        save.chenxi.hand = ["combo", "wall"];
        const enemy = shadowEnemy(save);
        const battle = new Battle(
          save,
          { ...enemy, hp: 1, speed: 1, owner: { ...enemy.owner!, hp: 100 } },
          () => 0.5,
        );
        battle.collection.splice(2);
        void playBattle(document.body, battle, false, () =>
          settleBattle(battle),
        );
      }, ready);
      const rows = page.locator(".battle-target");
      await expect(rows.first()).toHaveAttribute("aria-current", "true");
      await expect(rows.first()).toContainText("影的靈獸・閃稜（雷）");
      await expect(rows.last().locator("progress")).toHaveJSProperty(
        "value",
        100,
      );
      await capture(page, "雙血條");
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      await page.locator('[data-card-id="combo"]').first().click();
      await page.locator('[data-battle-action="play"]').click();
      await page.clock.runFor(700);
      await expect(page.locator(".battle-transition")).toHaveText(
        "影的靈獸倒下了！接下來直面影本人！",
      );
      await expect(page.locator(".battle-opponent")).toBeHidden();
      await expect(rows.first()).toContainText("已倒下");
      await expect(rows.first().locator("progress")).toHaveJSProperty(
        "value",
        0,
      );
      await expect(rows.last()).toHaveAttribute("aria-current", "true");
      await page.clock.runFor(1850);
      await expect(
        page.locator(".battle-shadow-owner .battle-hit"),
      ).toBeVisible();
      await expect(rows.last().locator("progress")).not.toHaveJSProperty(
        "value",
        100,
      );
      await capture(page, "影本人受擊");
    });

    test("初次對決顯示墨環，勝利後掉落線索", async ({ page }) => {
      test.setTimeout(60_000);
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
      const shadow = page.locator('.battle-shadow-owner img[alt="影"]');
      await expect(shadow).toBeVisible();
      await expect
        .poll(() =>
          shadow.evaluate((img: HTMLImageElement) => img.naturalWidth),
        )
        .toBeGreaterThan(0);
      const shadowBox = (await shadow.boundingBox())!;
      const beastBox = (await page.locator(".battle-opponent").boundingBox())!;
      const heroBox = (await page.locator(".battle-hero-stand").boundingBox())!;
      expect(shadowBox.x).toBeGreaterThanOrEqual(0);
      if (orientation === "portrait") {
        expect(shadowBox.x + shadowBox.width / 2).toBeLessThan(
          viewport.width / 2,
        );
        expect(beastBox.x + beastBox.width / 2).toBeLessThan(
          viewport.width / 2,
        );
        expect(shadowBox.y).toBeGreaterThan(beastBox.y + beastBox.height);
        expect(heroBox.x + heroBox.width / 2).toBeGreaterThan(
          viewport.width / 2,
        );
      } else {
        expect(shadowBox.x + shadowBox.width / 2).toBeLessThan(
          beastBox.x + beastBox.width / 2,
        );
      }
      expect(Math.abs(shadowBox.height - heroBox.height)).toBeLessThanOrEqual(
        1,
      );
      if (orientation === "portrait") {
        for (const selector of [
          ".battle-enemy hgroup",
          ".battle-enemy .battle-hp-track",
          ".battle-opponent small",
        ]) {
          const labels = await page.locator(selector).all();
          for (const item of labels) {
            const label = (await item.boundingBox())!;
            const overlap =
              shadowBox.x < label.x + label.width &&
              shadowBox.x + shadowBox.width > label.x &&
              shadowBox.y < label.y + label.height &&
              shadowBox.y + shadowBox.height > label.y;
            expect(overlap, selector).toBe(false);
          }
        }
      }
      if (process.env.CHENXI_BATCH2_SCREENSHOTS) {
        await page.screenshot({
          path: `${process.env.CHENXI_BATCH2_SCREENSHOTS}/${viewport.width}x${viewport.height}-ying.png`,
        });
      }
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
      const letter = await openFatherLetter(page, await saved(page));
      await expect(letter.locator(".chenxi-script-letter-sign")).toHaveText(
        "——爸爸",
      );
      await page.keyboard.press("Enter");
      await expect(script(page).locator(".chenxi-script-text")).toHaveText(
        "他……早就知道自己可能回不來。",
      );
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
      await expectPortrait(page, "awake1");
    });

    test("第一個覺醒對決開場使用狂傲立繪", async ({ page }) => {
      await load(page, {
        ...strong,
        chenxi: {
          ...strong.chenxi,
          shadow: { ...strong.chenxi.shadow, active: true, duels: 1, line: 0 },
        },
      });
      await debugAction(page, "meet");
      await showScene(page, "duel-open", "同一格了。別走神。");
      await expectPortrait(page, "awake2");
      await shadowCapture(page, "08-awake2");
      await skip(page);
    });

    async function shadowCapture(page: Page, name: string) {
      const directory = process.env.SHADOW_ART_SCREENSHOTS;
      if (directory)
        await page.screenshot({
          path: `${directory}/${orientation}-${name}.png`,
        });
    }

    test("棋子共用尺寸，兩個方向逐格走路並切換覺醒圖", async ({ page }) => {
      await load(page, {
        ...ready,
        chenxi: {
          ...ready.chenxi,
          shadow: { ...ready.chenxi.shadow, active: true, tile: 0 },
        },
      });
      const rival = page.locator(".board-rival");
      const current = rival.locator('image[visibility="visible"]');
      const player = page.locator('.board-pawn image[visibility="visible"]');
      await expect(current).toHaveAttribute("href", /shadow-stand\.webp$/);
      for (const attribute of ["width", "height"])
        expect(await current.getAttribute(attribute)).toBe(
          await player.getAttribute(attribute),
        );
      await expect(rival).toHaveAttribute("data-tile", "0");
      await expect(rival).toHaveAttribute("aria-label", "影");
      expect(await rival.getAttribute("transform")).not.toBe(
        await page.locator(".board-pawn").getAttribute("transform"),
      );
      await shadowCapture(page, "01-same-tile");

      // Render fixed animation times with the real board view for reproducible screenshots.
      const pawns = await page.evaluateHandle(async (orientation) => {
        const viewPath = "/src/board-view.ts";
        const layoutPath = "/src/data/chenxi-board.ts";
        const trackPath = "/src/board-track.ts";
        const { boardView }: typeof import("../../src/board-view") =
          await import(viewPath);
        const { chenxiBoard }: typeof import("../../src/data/chenxi-board") =
          await import(layoutPath);
        const { measureTrack }: typeof import("../../src/board-track") =
          await import(trackPath);
        const svg = document.querySelector<SVGSVGElement>(".board-track")!;
        const layout = chenxiBoard.layouts[orientation];
        const { centers } = measureTrack(layout);
        const view = boardView(
          svg,
          layout,
          orientation,
          chenxiBoard,
          "girl",
          false,
          chenxiBoard.maps[orientation],
          () => {},
        );
        view.place(0, "stand", 1);
        view.setRivalAwake(false);
        view.placeRival(0);
        const down = centers[1].y > centers[0].y ? [0, 1] : [1, 0];
        return { view, down };
      }, orientation);

      const walk = (front: boolean) =>
        pawns.evaluate(({ view, down }, front) => {
          const [from, to] = front ? down : [...down].reverse();
          view.drawRival(from, to, 0.5);
        }, front);
      const frames = await rival
        .locator('image[data-pose*="-"]')
        .evaluateAll((images) =>
          images.map((image) => image.getAttribute("href")),
        );
      expect(frames).toHaveLength(16);
      for (const direction of ["front", "back"])
        for (let frame = 1; frame <= 8; frame++)
          expect(
            frames.some((url) =>
              url?.endsWith(`shadow-${direction}-${frame}.webp`),
            ),
          ).toBe(true);
      await walk(true);
      await expect(current).toHaveAttribute("data-pose", "front-5");
      const frontUrl = await current.getAttribute("href");
      await expect(current).toHaveCSS("filter", "none");
      await shadowCapture(page, "02-walk-front");
      await walk(false);
      await expect(current).toHaveAttribute("data-pose", "back-5");
      await shadowCapture(page, "03-walk-back");
      await pawns.evaluate(({ view }) => view.placeRival(0, "win"));
      await expect(current).toHaveAttribute("href", /shadow-win\.webp$/);
      await pawns.evaluate(({ view }) => view.setRivalAwake(true));
      await expect(current).toHaveAttribute("href", /shadow-awake-win\.webp$/);
      await pawns.evaluate(({ view }) => view.placeRival(0));
      await expect(current).toHaveAttribute(
        "href",
        /shadow-awake-stand\.webp$/,
      );
      await expect(current).toHaveCSS("filter", "none");
      await shadowCapture(page, "04-awakened-stand");
      await walk(true);
      await expect(current).toHaveAttribute("href", frontUrl!);
      await expect(current).toHaveCSS(
        "filter",
        "drop-shadow(rgb(201, 184, 255) 0px 0px 3px)",
      );
      await shadowCapture(page, "05-awakened-walk");
      await current.evaluate((image) => image.removeAttribute("href"));
      await walk(true);
      await expect(current).toHaveAttribute(
        "href",
        /shadow-awake-stand\.webp$/,
      );
      await pawns.evaluate(({ view }) => view.placeRival(null));
      await expect(rival).toHaveCount(0);
      await pawns.dispose();
    });

    test("立繪載入失敗時仍能讀台詞與繼續對話", async ({ page }) => {
      await page.route("**/shadow-mock.webp", (route) =>
        route.fulfill({ status: 404 }),
      );
      await load(page, ready);
      await debugAction(page, "intro");
      await showScene(page, "shadow-intro");
      await next(page);
      await next(page);
      await expect(script(page)).toContainText("……還沒醒啊。");
      await expect(script(page).locator(".chenxi-script-speaker")).toHaveText(
        "影",
      );
      await expect(portrait(page)).toHaveCount(0);
      await next(page);
      await expect(script(page)).toContainText("人已經走遠了。");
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
      ).toHaveAttribute("href", /blank-rival-lv1\.webp/);
      await expect(
        page.locator('.district-house[data-house-tile="4"]'),
      ).toHaveAttribute("href", /chenxi-houses\/rival-lv1\.webp/);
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
          cash: ready.cash + 52000,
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

const rivalImage = (page: Page) =>
  page.locator('.board-rival image[visibility="visible"]');

async function expectRivalPose(
  page: Page,
  pose: "stand" | "win",
  awake: boolean,
) {
  await expect(rivalImage(page)).toHaveAttribute("data-pose", pose);
  await expect(rivalImage(page)).toHaveAttribute(
    "href",
    new RegExp(`shadow-${awake ? "awake-" : ""}${pose}\\.webp$`),
  );
}

const portraitViewport = { width: 390, height: 844 };
const landscapeViewport = { width: 1440, height: 900 };
for (const viewport of [portraitViewport, landscapeViewport]) {
  test.describe(`影的勝利姿勢 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    async function capturePose(page: Page, event: string) {
      const directory = process.env.POSE_FIX_SCREENSHOTS;
      if (directory)
        await page.screenshot({
          path: `${directory}/shadow-${event}-${viewport.width}x${viewport.height}.jpg`,
          quality: 90,
        });
    }

    test("對決落敗後覺醒勝利姿勢保留至擲骰", async ({ page }) => {
      await load(page, { ...ready, chenxi: { ...ready.chenxi, hp: 0 } });
      await debugAction(page, "meet");
      await showScene(page, "duel-reveal");
      await skip(page);
      await choice(page, "自動戰鬥").click();
      await finishBattle(page, "戰鬥落敗");
      await showScene(page, "duel-loss");
      await expectRivalPose(page, "stand", true);
      await skip(page);
      await expect(script(page)).toHaveCount(0);
      await expectRivalPose(page, "win", true);
      await expect
        .poll(async () => {
          const save = await saved(page);
          return {
            version: save.version,
            losses: save.chenxi.shadow.losses,
            hasPose: /"[^"]*pose"\s*:/i.test(JSON.stringify(save)),
          };
        })
        .toEqual({ version: 1, losses: 1, hasPose: false });
      await capturePose(page, "duel-loss");

      const previousRival = await page.locator(".board-rival").elementHandle();
      await page.setViewportSize(
        viewport === portraitViewport ? landscapeViewport : portraitViewport,
      );
      await expect
        .poll(() => previousRival.evaluate((node) => node.isConnected))
        .toBe(false);
      await expectRivalPose(page, "win", true);

      const reopened = await page.context().newPage();
      await reopened.goto("/?debug=chenxi");
      await openSlot(reopened);
      await expectRivalPose(reopened, "stand", true);
      await reopened.close();

      await page.locator("#roll").click();
      await expectRivalPose(page, "stand", true);
    });

    test("強制收購確認後勝利，下一次移動後站立", async ({ page }) => {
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
      await expectRivalPose(page, "stand", false);
      await confirm(page);
      await expect(dialog(page)).toHaveCount(0);
      await expectRivalPose(page, "win", false);
      await capturePose(page, "buyout");

      await debugAction(page, "shadowTurn", [1, 1], true);
      await expectRivalPose(page, "stand", false);
      await expect
        .poll(async () => (await saved(page)).chenxi.shadow.tile)
        .not.toBe(4);
    });

    test("玩家對決獲勝後維持站立", async ({ page }) => {
      await load(page, strong);
      await debugAction(page, "meet");
      await showScene(page, "duel-reveal");
      await skip(page);
      await choice(page, "自動戰鬥").click();
      await finishBattle(page, "戰鬥勝利");
      for (const scene of ["duel-win", "duel-clue", "clue1", "visit"]) {
        await showScene(page, scene);
        await skip(page);
      }
      await expect(page.locator("#roll")).toBeEnabled();
      await expectRivalPose(page, "stand", true);
    });
  });
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 360, height: 780 },
  { width: 1280, height: 800 },
]) {
  const size = `${viewport.width}x${viewport.height}`;
  test.describe(`墨環接入・戰鬥 ${size}`, () => {
    async function capture(page: Page, scene: string) {
      const directory = process.env.MOHUAN_PUNCH_SCREENSHOTS;
      if (directory)
        await page.screenshot({
          path: `${directory}/battle-${scene}-${size}.jpg`,
          quality: 90,
          animations: "disabled",
        });
    }

    for (const [turn, level, name, id] of [
      [0, 2, "閃稜", "shanleng"],
      [32, 12, "雷環", "leihuan"],
      [72, 26, "霆冕", "tingmian"],
    ] as const) {
      test(`Lv${level} ${name}・影使用墨環待機與三個動作`, async ({ page }) => {
        await page.setViewportSize(viewport);
        const save: Save = {
          ...ready,
          turn,
          stats: { ...ready.stats, fitness: 800 },
          chenxi: {
            ...ready.chenxi,
            beast: { id: "b1", species: "shanleng", level, xp: 0 },
            hand: ["wall", "seal"],
            story: { ...ready.chenxi.story, awakened: true },
          },
        };
        await load(page, save);
        if (turn > 60) {
          // Loaded saves cap the board at 60 turns. Render the same production
          // opponent and battle view with the extended-turn fixture.
          await page.evaluate(async (save) => {
            const shadowPath = "/src/game/chenxi-shadow.ts";
            const battlePath = "/src/game/battle.ts";
            const viewPath = "/src/battle-view.ts";
            const {
              shadowEnemy,
            }: typeof import("../../src/game/chenxi-shadow") = await import(
              shadowPath
            );
            const {
              Battle,
              settleBattle,
            }: typeof import("../../src/game/battle") = await import(
              battlePath
            );
            const { playBattle }: typeof import("../../src/battle-view") =
              await import(viewPath);
            const battle = new Battle(save, shadowEnemy(save));
            void playBattle(document.body, battle, false, () =>
              settleBattle(battle),
            );
          }, save);
        } else {
          await debugAction(page, "meet");
          await showScene(page, "duel-reveal");
          await skip(page);
          await choice(page, "親自戰鬥").click();
        }
        const battle = page.getByRole("dialog", { name: `${name}・影` });
        const opponent = battle.locator('.battle-opponent[data-owner="影"]');
        const idle = opponent.locator(`img[alt="${name}"]`);
        await expect(battle).toBeVisible();
        await expect(idle).toHaveAttribute(
          "src",
          new RegExp(`_${id}_mohuan\\.png(?:\\?.*)?$`),
        );
        await expect(idle).toHaveCSS("filter", "none");
        for (const pose of ["charge", "attack", "hit"]) {
          const frame = opponent.locator(`[data-frame="${pose}"]`);
          await expect(frame).toHaveAttribute(
            "src",
            new RegExp(`_${id}_mohuan_${pose}\\.webp(?:\\?.*)?$`),
          );
          await expect(frame).toHaveCSS("filter", "none");
        }
        await expect(opponent).toHaveAttribute("data-frames-ready", "");
        await expect(
          battle.locator(".battle-ally .battle-sprite-crop img"),
        ).toHaveAttribute("src", new RegExp(`_${id}\\.png(?:\\?.*)?$`));
        await idle.evaluate((img: HTMLImageElement) => img.decode());
        await capture(page, `${id}-idle`);

        await page.clock.install();
        await page.clock.pauseAt(new Date(Date.now() + 1000));
        await page
          .locator('[data-card-id="seal"]')
          .first()
          .evaluate((button: HTMLButtonElement) => button.click());
        await page
          .locator('[data-battle-action="play"]')
          .evaluate((button: HTMLButtonElement) => button.click());
        for (
          let i = 0;
          i < 3 && (await opponent.getAttribute("data-pose")) !== "charge";
          i++
        ) {
          await page.clock.runFor(650);
        }
        await expect(opponent.locator('[data-frame="charge"]')).toBeVisible();
        await page.clock.runFor(290);
        await expect(opponent.locator('[data-frame="attack"]')).toBeVisible();
        await capture(page, `${id}-attack`);
      });
    }

    test("平常戰的黑幫手下丙和玩家閃稜使用淺色原圖", async ({ page }) => {
      await page.setViewportSize(viewport);
      await load(page, {
        ...ready,
        chenxi: {
          ...ready.chenxi,
          beast: { id: "b1", species: "shanleng", level: 1, xp: 0 },
        },
      });
      await menu(page);
      await page.evaluate(() => {
        const rolls = [0.5, 0.4];
        Math.random = () => rolls.shift() ?? 0.8;
      });
      await choice(page, "平常戰").click();
      await choice(page, "親自戰鬥").click();
      const battle = page.getByRole("dialog", { name: "閃稜・黑幫手下丙" });
      await expect(battle).toBeVisible();
      for (const side of ["opponent", "ally"]) {
        const actor = battle.locator(`.battle-${side}`);
        const idle = actor.locator('img[alt="閃稜"]');
        await expect(idle).toHaveAttribute("src", /_shanleng\.png(?:\?.*)?$/);
        for (const pose of ["charge", "attack", "hit"]) {
          await expect(actor.locator(`[data-frame="${pose}"]`)).toHaveAttribute(
            "src",
            new RegExp(`_shanleng_${pose}\\.webp(?:\\?.*)?$`),
          );
        }
        await idle.evaluate((img: HTMLImageElement) => img.decode());
      }
      await capture(page, "gang-shanleng");
    });
  });
}
