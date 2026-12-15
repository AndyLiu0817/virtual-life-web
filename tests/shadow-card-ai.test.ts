import { expect, test } from "vitest";
import { shadowTrapRules } from "../src/data/map-card-ai";
import { mapCards } from "../src/data/map-cards";
import { planShadowCard, shadowTurn } from "../src/game/chenxi-shadow";
import { activateShield } from "../src/game/map-card-state";
import { shopForShadow } from "../src/game/shadow-card-plan";
import { bossFixture } from "./boss-fixtures";

const property = (owner: string, invested = 20000) => ({
  owner,
  level: 1 as const,
  invested,
});
const zero = () => 0;
function active(hand: string[]) {
  const save = bossFixture();
  save.cash = 100000;
  save.boardTile = 9;
  save.chenxi.shadow = {
    ...save.chenxi.shadow,
    active: true,
    tile: 4,
    cash: 40000,
    mapHand: hand,
  };
  save.chenxi.mapHand = [];
  return save;
}

test("影回合開始會打出防護罩，保護中則選其他卡", () => {
  const save = active(["shield", "shield", "audit"]);
  expect(planShadowCard(save, zero)).toEqual({
    kind: "defense",
    id: "shield",
    cost: 0,
  });
  const played = activateShield(save, "shadow");
  expect(played.chenxi.shadow).toMatchObject({
    mapHand: ["shield", "audit"],
    shielded: true,
    usedTurn: save.turn,
    cash: save.chenxi.shadow.cash,
  });
  expect(planShadowCard(played, zero)).toBeNull();
  const later = { ...played, turn: played.turn + 1 };
  expect(planShadowCard(later, zero)?.id).toBe("audit");
  expect(activateShield(later, "shadow")).toBe(later);
});

test("影只在身價與覺醒條件通過時抽籤，測試兩個機率邊界", () => {
  const save = active(["audit"]);
  expect(planShadowCard(save, () => 0.59)?.id).toBe("audit");
  expect(planShadowCard(save, () => 0.6)).toBeNull();
  save.chenxi.shadow.cash = 140000;
  expect(planShadowCard(save, () => 0.24)?.id).toBe("audit");
  expect(planShadowCard(save, () => 0.25)).toBeNull();
  save.chenxi.shadow.cash = 220000;
  expect(planShadowCard(save, zero)).toBeNull();
  save.chenxi.shadow.cash = 40000;
  save.chenxi.story.awakened = false;
  expect(planShadowCard(save, zero)).toBeNull();
});

test("陷害冷卻只擋下一回合，出過牌或凍結時不能再出", () => {
  const save = active(["audit"]);
  save.chenxi.shadow.lastTrapTurn = save.turn - 1;
  expect(planShadowCard(save, zero)).toBeNull();
  save.chenxi.shadow.lastTrapTurn--;
  expect(planShadowCard(save, zero)?.id).toBe("audit");
  save.chenxi.shadow.usedTurn = save.turn;
  expect(planShadowCard(save, zero)).toBeNull();
  save.chenxi.shadow.usedTurn = null;
  save.chenxi.shadow.frozen = true;
  expect(planShadowCard(save, zero)).toBeNull();
});

test("依順位挑首張可用卡，錢不夠則看下一張", () => {
  const save = active(["audit", "freeze", "burn"]);
  save.chenxi.districts = { 1: property("player") };
  expect(planShadowCard(save, zero)?.id).toBe("freeze");
  save.chenxi.shadow.cash = 9000;
  expect(planShadowCard(save, zero)?.id).toBe("audit");
  save.chenxi.shadow.cash = 3000;
  save.chenxi.mapHand = ["shield"];
  expect(planShadowCard(save, zero)?.id).toBe("burn");
});

test("逐條測陷害條件與多目標的優先順序", () => {
  const save = active([
    "freeze",
    "audit",
    "poach",
    "snatch",
    "lost",
    "bearrumor",
    "beastaway",
    "burn",
    "rentup",
    "closure",
  ]);
  const rule = (id: string) => shadowTrapRules.find((rule) => rule.id === id)!;
  for (const id of [
    "freeze",
    "snatch",
    "lost",
    "bearrumor",
    "beastaway",
    "burn",
    "rentup",
    "closure",
  ])
    expect(rule(id).when(save), id).toBe(false);
  expect(rule("audit").when(save)).toBe(true);
  save.cash = 29999;
  expect(rule("audit").when(save)).toBe(false);
  expect(rule("poach").when(save)).toBe(true);
  save.chenxi.history[save.chenxi.job] = 2;
  expect(rule("poach").when(save)).toBe(false);
  save.chenxi.mapHand = ["waiver"];
  expect(rule("snatch").when(save)).toBe(true);
  expect(rule("burn").when(save)).toBe(true);
  save.chenxi.districts = {
    1: property("player"),
    4: property("player", 30000),
    7: property("shadow"),
  };
  for (const id of ["freeze", "lost", "rentup", "closure"])
    expect(rule(id).when(save), id).toBe(true);
  expect(rule("closure").target?.(save)).toBe(4);
  save.chenxi.mapCards.freezeImmuneUntil = save.turn;
  expect(rule("freeze").when(save)).toBe(false);
  save.chenxi.stocks.market.shuxiang.player = 300;
  expect(rule("bearrumor").when(save)).toBe(true);
  expect(rule("bearrumor").target?.(save)).toBe("shuxiang");
  save.chenxi.economy.lots = {
    20: {
      owner: "player",
      id: "b2",
      species: "qinglv",
      level: 2,
      xp: 0,
      invested: 0,
    },
    29: {
      owner: "player",
      id: "b3",
      species: "qinglv",
      level: 8,
      xp: 0,
      invested: 0,
    },
  };
  expect(rule("beastaway").when(save)).toBe(true);
  expect(rule("beastaway").target?.(save)).toBe(29);
});

test.each([
  ["fixeddice", 2, [1, 1], 2, 4],
  ["twinroll", 2, [1, 1], 2, 4],
  ["swiftshoes", 2, [1, 1], 5, 7],
  ["backtrack", 6, [1, 1], 2, 4],
] as const)("影的 %s 瞄準合格街區", (id, from, dice, steps, tile) => {
  const save = active([id]);
  save.chenxi.story.awakened = false;
  save.chenxi.shadow.tile = from;
  if (id === "swiftshoes") save.chenxi.districts[4] = property("player");
  const plan = planShadowCard(save, zero, () => [...dice]);
  expect(plan).toMatchObject({ id, kind: "move", steps });
  if (plan?.kind !== "move") throw new Error("缺少移動計畫");
  const result = shadowTurn(save, undefined, zero, { cardPlay: plan })!;
  expect(result.path.at(-1)).toBe(tile);
  expect(result.save.chenxi.shadow.mapHand).not.toContain(id);
  expect(result.save.chenxi.mapCards.log.at(-1)).toMatchObject({
    by: "shadow",
    id,
  });
});

test("不預判岔路，沒有好格就不消耗移動卡", () => {
  const save = active(["fixeddice", "swiftshoes"]);
  save.chenxi.shadow.tile = 11;
  expect(planShadowCard(save, zero)).toBeNull();
});

test("影只在現金超過 15,000 元時購買 D～B 級地圖卡", () => {
  const save = active([]);
  save.chenxi.shadow.tile = 13;
  save.chenxi.shadow.cash = 15000;
  expect(shopForShadow(save, zero)).toBeNull();
  expect(shadowTurn(save, [1, 1], zero)?.save.chenxi.shadow.mapHand).toEqual(
    [],
  );
  save.chenxi.shadow.cash++;
  for (const [random, grade, price] of [
    [0, "D", 1000],
    [0.5, "C", 1500],
    [0.99, "B", 3000],
  ] as const) {
    const card = shopForShadow(save, () => random)!;
    expect(mapCards[card.id].grade).toBe(grade);
    expect(card.price).toBe(price);
  }
  const result = shadowTurn(save, [1, 1], zero)!;
  expect(result.save.chenxi.shadow.cash).toBe(14001);
  expect(result.save.chenxi.shadow.mapHand).toHaveLength(1);
});
