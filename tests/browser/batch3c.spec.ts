import { mkdir } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { basicAttackIds } from "../../src/data/battle-cards";
import { cityMinigameNames } from "../../src/data/chenxi-city-minigames";
import { starterBattleDeck } from "../../src/game/battle-deck";
import { bossFixture } from "../boss-fixtures";
import { confirmStarterCards, loadPolishSave } from "./polish-fixtures";

const key = "virtual-life-web:v3:slot:0";
const button = (page: Page | Locator, name: string) =>
  page.getByRole("button", { name, exact: true });
const session = (page: Page) => page.locator(".battle-session[open]");
const menu = (page: Page) =>
  page.locator("[aria-controls=hud-menu]:visible").first().click();
const readCards = (page: Page) =>
  page.evaluate((storageKey) => {
    const { hand, cardBox } = JSON.parse(
      localStorage.getItem(storageKey)!,
    ).chenxi;
    return { hand, cardBox };
  }, key);
const basicIds = new Set<string>(basicAttackIds);
const game = bossFixture(4, "shuoxin");

async function openBattleFixture(page: Page) {
  const fixture = (url: URL) => url.pathname === "/__batch3c-battle";
  await page.route(fixture, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html lang="zh-Hant-TW"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><body></body></html>',
    }),
  );
  await page.goto("/__batch3c-battle");
  await page.unroute(fixture);
  await page.evaluate(async () => {
    const styles = "/src/style.css";
    await import(styles);
  });
}

async function screenshot(page: Page, name: string) {
  const directory = process.env.CHENXI_BATCH3C_SCREENSHOTS;
  if (!directory || test.info().repeatEachIndex !== 0) return;
  await mkdir(directory, { recursive: true });
  const { width, height } = page.viewportSize()!;
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.querySelectorAll<HTMLImageElement>("dialog[open] img")].map(
        (img) => img.decode().catch(() => {}),
      ),
    );
  });
  await page.screenshot({
    path: `${directory}/${width}x${height}-${name}.jpg`,
    type: "jpeg",
    quality: 88,
    animations: "disabled",
  });
}

type Box = NonNullable<Awaited<ReturnType<Locator["boundingBox"]>>>;
async function box(locator: Locator): Promise<Box> {
  await expect(locator).toBeVisible();
  return (await locator.boundingBox())!;
}
function disjoint(a: Box, b: Box) {
  return (
    a.x + a.width <= b.x ||
    b.x + b.width <= a.x ||
    a.y + a.height <= b.y ||
    b.y + b.height <= a.y
  );
}
function inside(inner: Box, outer: Box) {
  expect(inner.x).toBeGreaterThanOrEqual(outer.x - 1);
  expect(inner.y).toBeGreaterThanOrEqual(outer.y - 1);
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width + 1);
  expect(inner.y + inner.height).toBeLessThanOrEqual(
    outer.y + outer.height + 1,
  );
}

async function checkArena(page: Page, shadow: boolean) {
  const { width, height } = page.viewportSize()!;
  const battle = session(page);
  const selectors = [
    ".battle-opponent",
    ".battle-hero",
    ".battle-ally",
    ...(shadow ? [".battle-shadow-owner"] : []),
  ];
  const actors = await Promise.all(
    selectors.map((selector) => box(battle.locator(selector))),
  );
  const obvious = await Promise.all(
    [
      ".battle-opponent small",
      ".battle-ally small",
      ".battle-enemy hgroup",
      ".battle-enemy .battle-hp-track",
      ".battle-side .battle-hp-track",
      ".battle-hand",
    ].map((selector) => box(battle.locator(selector).first())),
  );
  for (const actor of actors) inside(actor, { x: 0, y: 0, width, height });
  if (width < height) {
    const [opponent, hero, ally, owner] = actors;
    for (const actor of [opponent, ...(owner ? [owner] : [])])
      expect(actor.x + actor.width / 2).toBeLessThan(width / 2);
    for (const actor of [hero, ally])
      expect(actor.x + actor.width / 2).toBeGreaterThan(width / 2);
    for (const actor of [opponent, hero])
      expect(actor.y + actor.height / 2).toBeLessThan(height / 2);
    for (const actor of [ally, ...(owner ? [owner] : [])])
      expect(actor.y + actor.height / 2).toBeGreaterThan(height / 2);
    const visible = [...actors, ...obvious];
    for (const [i, actor] of visible.entries()) {
      for (const other of visible.slice(i + 1))
        expect(disjoint(actor, other), JSON.stringify({ actor, other })).toBe(
          true,
        );
    }
  }
  if (!shadow)
    await expect(battle.locator(".battle-shadow-owner")).toHaveCount(0);
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test.describe(`3C ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, reducedMotion: "reduce" });
    test.describe.configure({ timeout: 90_000, mode: "parallel" });

    test("新遊戲的 15 張卡可歸入卡匣，取消不變更存檔，空卡組可打出一般攻擊", async ({
      page,
    }) => {
      await page.addInitScript(() => {
        Math.random = () => 0.5;
      });
      await page.goto("/?debug=chenxi", { waitUntil: "commit" });
      await button(page, "直接出社會").click();
      await page.getByLabel("女主角").check();
      await page.getByLabel("名字").fill("小晴");
      await button(page, "開始").click();
      await confirmStarterCards(page);
      await button(page.locator(".board-dialog[open]"), "確定").click();
      await expect(
        page.getByRole("heading", { name: "晨曦市棋盤" }),
      ).toBeVisible();
      await menu(page);
      await button(page, "戰鬥卡匣").click();

      const editor = page.getByRole("dialog", { name: "戰鬥卡匣" });
      const deck = editor.getByRole("region", { name: "卡組 15／30" });
      const deckCards = editor.locator('[data-box-list="hand"] button');
      await expect(deck).toBeVisible();
      await expect(deckCards).toHaveCount(15);
      expect((await readCards(page)).hand).toEqual(starterBattleDeck);
      await expect(
        editor.getByText(
          "開戰時依火、水、木、土、雷的順序補入一般攻擊卡，每種屬性最多 1 張，卡組上限 30 張。",
        ),
      ).toBeVisible();
      const field = await box(editor);
      inside(field, { x: 0, y: 0, ...viewport });
      expect(
        await editor.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      ).toBe(true);
      await deckCards.first().click();
      await expect(
        editor.getByRole("heading", { name: "卡組 14／30" }),
      ).toBeVisible();
      await expect(
        editor.getByRole("heading", { name: "卡匣 1" }),
      ).toBeVisible();
      await screenshot(page, "card-box");
      await button(editor, "完成").click();
      await expect(page.locator("#battle-hand")).toHaveText(
        "戰鬥卡 14（卡匣 1）",
      );

      await page.locator("#battle-hand").click();
      await deckCards.first().click();
      await button(editor, "取消").click();
      await expect(page.locator("#battle-hand")).toHaveText(
        "戰鬥卡 14（卡匣 1）",
      );

      await page.locator("#battle-hand").click();
      for (let i = 0; i < 14; i++) await deckCards.first().click();
      await expect(
        editor.getByRole("heading", { name: "卡組 0／30" }),
      ).toBeVisible();
      await button(editor, "完成").click();
      await expect(page.locator("#battle-hand")).toHaveText(
        "戰鬥卡 0（卡匣 15）",
      );
      await expect.poll(async () => (await readCards(page)).hand).toEqual([]);
      await page.evaluate(
        ({ key, beast }) => {
          const save = JSON.parse(localStorage.getItem(key)!);
          save.chenxi.beast = beast;
          save.chenxi.story.awakened = true;
          save.chenxi.story.shadowIntroSeen = true;
          save.tutorial.cityBattle = true;
          localStorage.setItem(key, JSON.stringify(save));
        },
        { key, beast: game.chenxi.beast },
      );
      await page.reload({ waitUntil: "commit" });
      await button(page, "繼續遊戲").click();
      await page.locator("#use-0").click();
      await expect(page.locator("#roll")).toBeEnabled({ timeout: 20_000 });

      await menu(page);
      await button(page, "平常戰").click();
      await button(page, "親自戰鬥").click();
      const battle = session(page);
      await expect(battle.locator(".battle-hand button")).toHaveCount(
        basicIds.size,
      );
      const ids = await battle
        .locator(".battle-hand button")
        .evaluateAll((cards) =>
          cards.map((card) => (card as HTMLElement).dataset.cardId!),
        );
      expect(new Set(ids)).toEqual(basicIds);
      await expect(battle.locator(".battle-card-loan")).toHaveCount(0);
      await expect(button(page, "戰鬥卡匣")).toBeHidden();
      await screenshot(page, "basic-hand");
      await battle.locator(".battle-hand button").first().click();
      await button(battle, "出牌").click();
      await expect(battle.locator(".battle-log")).toContainText(
        /一般攻擊 −\d+/,
      );
    });

    test("野生及影的擂台位置、無借牌手牌與共鳴紀錄", async ({ page }) => {
      await openBattleFixture(page);
      const fight = async (shadow: boolean) => {
        await page.evaluate(
          async ({ save, shadow }) => {
            const rules = "/src/game/battle.ts";
            const view = "/src/battle-view.ts";
            const { Battle, wildBeastEnemy, settleBattle } = await import(
              rules
            );
            const { playBattle } = await import(view);
            save.chenxi.hand = ["spark", "resonance_fire"];
            save.chenxi.cardBox = ["judgment"];
            const enemy = {
              ...wildBeastEnemy(shadow ? "shanleng" : "nixin", 1),
              hp: 1000,
              attack: 4,
              speed: 1,
            };
            if (shadow) enemy.name = "影";
            const battle = new Battle(save, enemy, () => 0);
            void playBattle(document.body, battle, false, () =>
              settleBattle(battle, () => 0.5),
            );
          },
          { save: game, shadow },
        );
        await expect(session(page)).toBeVisible();
      };
      await fight(false);
      await checkArena(page, false);
      await screenshot(page, "wild-battle");
      const battle = session(page);
      const ids = await battle
        .locator(".battle-hand button")
        .evaluateAll((cards) =>
          cards.map((card) => (card as HTMLElement).dataset.cardId!),
        );
      expect(
        ids.every(
          (id) => basicIds.has(id) || ["spark", "resonance_fire"].includes(id),
        ),
      ).toBe(true);
      await battle
        .locator('.battle-hand [data-card-id="resonance_fire"]')
        .click();
      await button(battle, "出牌").click();
      await expect(battle.locator(".battle-log")).toContainText("共鳴 ×1.25");
      await expect(
        battle.locator(".battle-log [data-resonance]"),
      ).toBeInViewport({ ratio: 1 });
      await screenshot(page, "resonance-log");
      await battle.evaluate((node: HTMLDialogElement) => {
        node.close();
        node.remove();
      });
      await fight(true);
      await checkArena(page, true);
      await screenshot(page, "shadow-battle");
    });

    test("追獵者戰從零張卡組補牌，空牌庫自動攻擊", async ({ page }) => {
      await openBattleFixture(page);
      const boss = page.getByRole("dialog", { name: "追獵者魔王戰" });
      const start = (exhausted: boolean) =>
        page.evaluate(
          async ({ save, exhausted }) => {
            const engine = "/src/game/boss-battle.ts";
            const view = "/src/boss-battle-view.ts";
            const flow = "/src/game/boss-flow.ts";
            const { BossBattle } = await import(engine);
            const { playBossBattle } = await import(view);
            const { saveBossBattle } = await import(flow);
            save.chenxi.hand = [];
            const battle = new BossBattle(save, () => 0.5, 42);
            if (exhausted) {
              battle.collection.splice(0);
              battle.state.hp.enemy = { lieleng: 1, zhangmu: 0, body: 0 };
            }
            void playBossBattle(
              document.body,
              battle,
              () => {
                localStorage.setItem(
                  "batch3c-boss",
                  JSON.stringify(saveBossBattle(save, battle)),
                );
              },
              async () => {},
              () => {},
            );
          },
          { save: game, exhausted },
        );

      await start(false);
      const cards = boss.locator("[data-hunter-card]");
      await expect(cards).toHaveCount(basicIds.size);
      const ids = await cards.evaluateAll((nodes) =>
        nodes.map((node) => (node as HTMLElement).dataset.cardId!),
      );
      expect(new Set(ids)).toEqual(basicIds);
      await cards.first().click();
      await boss.locator('[data-hunter-action="play"]').click();
      await expect(boss.locator(".hunter-log")).toContainText(/一般攻擊 −\d+/);
      const savedBattle = () =>
        page.evaluate(() => JSON.parse(localStorage.getItem("batch3c-boss")!));
      await expect
        .poll(async () =>
          (await savedBattle()).chenxi.boss.battle.fillerCounts.reduce(
            (sum: number, n: number) => sum + n,
            0,
          ),
        )
        .toBe(basicIds.size - 1);
      expect((await savedBattle()).chenxi.hand).toEqual([]);
      await boss.evaluate((dialog: HTMLDialogElement) => dialog.close());
      await start(true);
      await expect
        .poll(
          async () => (await savedBattle()).chenxi.boss.battle.hp.enemy.lieleng,
        )
        .toBe(0);
      await expect(boss).toHaveCount(0);
    });

    test("外送三條車道都看得見騎士，套圈圈蓄力和出手都看得見圈", async ({
      page,
    }) => {
      await loadPolishSave(page, game, {
        waitUntil: "domcontentloaded",
        random: 0.5,
      });
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      const open = async (id: "delivery" | "ringtoss") => {
        await menu(page);
        await page.locator(`[data-chenxi-debug="minigame-${id}"]`).click();
        const dialog = page.getByRole("dialog", {
          name: cityMinigameNames[id],
          exact: true,
        });
        await button(dialog, "開始").click();
        await page.clock.runFor(32);
        return dialog;
      };
      const delivery = await open("delivery");
      const left = button(delivery, "向左");
      const right = button(delivery, "向右");
      const rider = delivery.locator(".delivery-player");
      const checkRider = async () => {
        const bounds = await box(rider);
        inside(bounds, await box(delivery.locator(".city-mg-field")));
        inside(await box(rider.locator("img")), bounds);
        expect(disjoint(bounds, await box(left))).toBe(true);
        expect(disjoint(bounds, await box(right))).toBe(true);
        return bounds.x;
      };
      const center = await checkRider();
      await screenshot(page, "delivery");
      await left.click();
      await page.clock.runFor(32);
      expect(await checkRider()).toBeLessThan(center);
      await right.click();
      await right.click();
      await page.clock.runFor(32);
      expect(await checkRider()).toBeGreaterThan(center);
      await page.clock.fastForward(31_000);
      const score = page.getByRole("dialog", {
        name: `${cityMinigameNames.delivery}・結算`,
      });
      await button(score, "確定").click();
      const ringtoss = await open("ringtoss");
      const charge = button(ringtoss, "按住蓄力，放開出手");
      const ring = ringtoss.locator(".ring-flight");
      const control = await box(charge);
      await page.mouse.move(
        control.x + control.width / 2,
        control.y + control.height / 2,
      );
      await page.mouse.down();
      await page.clock.runFor(300);
      expect(disjoint(await box(ring), control)).toBe(true);
      await screenshot(page, "ringtoss");
      await page.mouse.up();
      await page.clock.runFor(100);
      expect(disjoint(await box(ring), control)).toBe(true);
    });
  });
}
