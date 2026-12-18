import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  basicAttackIds,
  battleCards,
  cardIds,
  type CardId,
} from "../../src/data/battle-cards";
import { bossFixture } from "../boss-fixtures";
import { bossDialog, loadPolishSave, startPolishBoss } from "./polish-fixtures";

const room = (page: Page) => page.locator(".battle-session[open]");
const positions = [
  { width: 360, height: 780 },
  { width: 390, height: 844 },
];
const elementFiles: Record<string, string> = {
  火: "fire",
  水: "water",
  木: "wood",
  土: "earth",
  雷: "thunder",
};

async function openBattle(
  page: Page,
  hand: readonly CardId[],
  enemyHp = 180,
  artFixture = false,
) {
  if (page.url() === "about:blank") await page.goto("/");
  await page.evaluate(
    async ({ hand, enemyHp, save, artFixture }) => {
      const rules = "/src/game/battle.ts";
      const view = "/src/battle-view.ts";
      const { Battle, settleBattle } = await import(rules);
      const { playBattle } = await import(view);
      save.chenxi.hand = [...hand];
      const donor = new Battle(save, undefined, () => 0.5);
      const battle = new Battle(
        save,
        {
          ...donor.enemy,
          hp: enemyHp,
          speed: 1,
          attack: 8,
        },
        () => 0.999,
      );
      if (artFixture) battle.collection.splice(0, Infinity, ...hand);
      void playBattle(document.body, battle, false, () =>
        settleBattle(battle, () => 0.5),
      );
    },
    { hand, enemyHp, artFixture, save: bossFixture(4, "shuoxin") },
  );
}

async function checkImages(
  cards: Locator,
  expected: readonly CardId[],
  count = expected.length,
) {
  await expect(cards).toHaveCount(count);
  for (const id of expected) {
    const card = cards
      .filter({
        has: cards.page().locator(`img.battle-card-art[src*="/${id}.webp"]`),
      })
      .first();
    await expect(card).toHaveAttribute("data-card-id", id);
    for (const [selector, file] of [
      [".battle-card-art", `/battle-cards/${id}.webp`],
      [
        ".map-card-el",
        `/elements/${elementFiles[battleCards[id].element]}.webp`,
      ],
    ]) {
      const img = card.locator(selector);
      const source = new URL(
        (await img.getAttribute("src"))!,
        cards.page().url(),
      );
      expect(source.pathname.endsWith(file)).toBe(true);
      const box = (await img.boundingBox())!;
      expect(box.width, id).toBeGreaterThanOrEqual(9);
      expect(box.height, id).toBeGreaterThanOrEqual(9);
      await expect(img).toHaveAttribute(
        "alt",
        selector === ".map-card-el" ? battleCards[id].element : "",
      );
      await expect(img).toHaveAttribute("loading", "eager");
      await expect(img).toHaveAttribute("decoding", "async");
      await expect
        .poll(() =>
          img.evaluate(
            (node: HTMLImageElement) => node.complete && node.naturalWidth > 0,
          ),
        )
        .toBe(true);
    }
  }
}

test("40 張插圖與 5 張屬性圖示在一般戰鬥手牌、抽卡對話框載入", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const groups = Array.from({ length: Math.ceil(cardIds.length / 8) }, (_, i) =>
    cardIds.slice(i * 8, i * 8 + 8),
  );
  for (const hand of [...groups, basicAttackIds]) {
    await openBattle(page, hand, 180, true);
    await checkImages(
      room(page).locator(
        `.battle-hand button:is(${hand.map((id) => `[data-card-id="${id}"]`).join(",")})`,
      ),
      hand,
    );
    await room(page).evaluate((dialog: HTMLDialogElement) => {
      dialog.close();
      dialog.remove();
    });
  }
  await page.evaluate(async () => {
    const view = "/src/battle-view.ts";
    const { showCardDraw } = await import(view);
    void showCardDraw(document.body, { kind: "battle", id: "charge" });
  });
  await checkImages(
    page
      .getByRole("dialog", { name: "抽到戰鬥卡" })
      .locator(".battle-card-face"),
    ["charge"],
  );
});

test("插圖或圖示載入失敗時顯示屬性圖形", async ({ page }) => {
  await page.route(/\/(?:battle-cards\/power|elements\/fire)\.webp/, (route) =>
    route.request().resourceType() === "image"
      ? route.abort()
      : route.continue(),
  );
  await openBattle(page, ["power", "critical"]);
  for (const id of ["power", "critical"]) {
    const symbol = room(page).locator(
      `[data-card-id="${id}"] .battle-card-symbol`,
    );
    await expect(symbol.locator(".battle-card-element")).toHaveCount(0);
    await expect(symbol.locator("..").locator(".map-card-el")).toHaveCount(0);
    await expect(symbol.locator(".battle-card-art")).toHaveCount(
      id === "power" ? 0 : 1,
    );
    if (id === "power")
      expect(
        await symbol.evaluate(
          (node) => getComputedStyle(node, "::after").display,
        ),
      ).not.toBe("none");
    await expect(symbol).toBeVisible();
  }
});

test("魔王戰沿用卡牌美術，直式兩個角色都有空間", async ({ page }) => {
  await page.setViewportSize(positions[0]);
  const save = bossFixture(14, "mingzhu");
  save.chenxi.hand = cardIds.slice(8, 16);
  await loadPolishSave(page, save, { motion: true });
  await startPolishBoss(page);
  const dialog = bossDialog(page);
  const cards = dialog.locator(".hunter-hand button");
  await expect(cards).toHaveCount(8);
  const ids = await cards.evaluateAll((nodes) =>
    nodes.map((node) => (node as HTMLElement).dataset.cardId as CardId),
  );
  expect(
    ids.every((id) =>
      [...cardIds.slice(8, 16), ...basicAttackIds].includes(id),
    ),
  ).toBe(true);
  await checkImages(cards, [...new Set(ids)], ids.length);
  const arena = (await dialog.locator(".hunter-arena").boundingBox())!;
  for (const actor of await dialog.locator(".hunter-combatant").all()) {
    const box = (await actor.boundingBox())!;
    expect(box.x).toBeGreaterThan(arena.x + 8);
    expect(box.x + box.width).toBeLessThan(arena.x + arena.width - 8);
    expect(box.y).toBeGreaterThan(arena.y);
    expect(box.y + box.height).toBeLessThan(arena.y + arena.height);
    expect(
      await actor.evaluate((node) =>
        node
          .getAnimations({ subtree: true })
          .some((animation) => animation.playState === "running"),
      ),
    ).toBe(true);
  }
});

for (const viewport of [
  ...positions,
  { width: 360, height: 900 },
  { width: 375, height: 812 },
  { width: 412, height: 915 },
]) {
  test(`骰子與選單至少保留 8px・${viewport.width}×${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await loadPolishSave(page, bossFixture());
    const dice = (await page.locator("#roll").boundingBox())!;
    const menu = (await page.locator(".hud-menu-trigger").boundingBox())!;
    expect(dice.x - (menu.x + menu.width)).toBeGreaterThanOrEqual(8);
    expect(dice.x).toBeGreaterThanOrEqual(0);
    expect(dice.y).toBeGreaterThanOrEqual(0);
    expect(dice.x + dice.width).toBeLessThanOrEqual(viewport.width);
    expect(dice.y + dice.height).toBeLessThanOrEqual(viewport.height);
  });
}

for (const viewport of positions) {
  test(`直式擂台分列左右・${viewport.width}×${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openBattle(page, ["power", "berserk", "critical"]);
    const area = room(page);
    const stage = (await area.locator(".battle-stage").boundingBox())!;
    const [enemy, hero, ally] = await Promise.all(
      ["opponent", "hero", "ally"].map(
        async (name) => (await area.locator(`.battle-${name}`).boundingBox())!,
      ),
    );
    for (const box of [enemy, hero, ally]) {
      expect(box.x).toBeGreaterThanOrEqual(stage.x);
      expect(box.y).toBeGreaterThanOrEqual(stage.y);
      expect(box.x + box.width).toBeLessThanOrEqual(stage.x + stage.width);
      expect(box.y + box.height).toBeLessThanOrEqual(stage.y + stage.height);
    }
    const centerX = (box: typeof enemy) => box.x + box.width / 2;
    expect(centerX(enemy)).toBeLessThan(viewport.width / 2);
    expect(centerX(hero)).toBeGreaterThan(viewport.width / 2);
    expect(centerX(ally)).toBeCloseTo(centerX(hero), 0);
    expect(enemy.y + enemy.height / 2).toBeLessThan(viewport.height / 2);
    expect(hero.y + hero.height / 2).toBeLessThan(viewport.height / 2);
    expect(ally.y + ally.height / 2).toBeGreaterThan(viewport.height / 2);
    expect(hero.y + hero.height).toBeLessThan(ally.y);
    expect(viewport.width - ally.x - ally.width).toBeGreaterThan(8);
  });
}

for (const automatic of [false, true]) {
  test(
    automatic ? "自動結束打出組合且不撤退" : "限時打出組合且不撤退",
    async ({ page }) => {
      await page.goto("/");
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now() + 1_000));
      await openBattle(
        page,
        [
          "escape",
          "power",
          "berserk",
          "critical",
          "wall",
          "seal",
          "swap",
          "allheal",
        ],
        10,
      );
      const dialog = room(page);
      await expect(
        dialog.getByRole("button", { name: "普通攻擊", exact: true }),
      ).toHaveCount(0);
      const click = (name: string) =>
        dialog
          .getByRole("button", { name })
          .evaluate((button: HTMLButtonElement) => button.click());
      if (automatic) await click("自動結束");
      else {
        await click("逃脫・土・D・撤退");
        await page.clock.runFor(37_400);
      }
      await expect(dialog.locator(".battle-log")).toContainText("拚命三郎");
      await page.clock.runFor(2_000);
      await expect(dialog.locator(".battle-result")).toContainText("戰鬥勝利");
    },
  );
}

test("角色呼吸、攻擊、受擊與減少動態模式", async ({ page }) => {
  await page.goto("/");
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1_000));
  await openBattle(page, ["firstaid", "allheal"]);
  const dialog = room(page);
  const animations = () =>
    dialog
      .locator(".battle-actor")
      .evaluateAll((actors) =>
        actors.map(
          (actor) =>
            actor
              .getAnimations({ subtree: true })
              .filter((animation) => animation.playState === "running").length,
        ),
      );
  await expect.poll(animations).toEqual([1, 1, 1]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(animations).toEqual([0, 0, 0]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const name of [/^急救包/, /^全體回復/, /^出牌$/])
    await dialog
      .getByRole("button", { name })
      .first()
      .evaluate((button: HTMLButtonElement) => button.click());
  await page.clock.runFor(290);
  await expect(
    dialog.locator('.battle-hero[data-pose="attack"]'),
  ).toBeVisible();
  await expect(
    dialog.locator('.battle-opponent[data-pose="hit"]'),
  ).toBeVisible();
  await page.clock.runFor(2_700);
  await expect(dialog.locator("[data-pose]")).toHaveCount(0);
});
