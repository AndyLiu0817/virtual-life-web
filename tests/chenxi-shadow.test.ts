import { expect, it } from "vitest";
import { beastStats } from "../src/data/beasts";
import {
  enterChenxi,
  buyOutRival,
  settleRivalToll,
  toll,
} from "../src/game/chenxi";
import {
  canDuelShadow,
  creditRival,
  settleShadowDuel,
  shadowDialogue,
  shadowEnemy,
  shadowTurn,
  withShadow,
} from "../src/game/chenxi-shadow";
import { createSave } from "../src/game/saves";
import type { Save } from "../src/game/saves";

const city = enterChenxi(
  createSave({
    name: "林小晴",
    gender: "girl",
    birthday: { month: 3, day: 14 },
    bloodType: "A",
  }),
);
const property = (owner: string, invested = 20000, level: 1 | 2 | 3 = 1) => ({
  owner,
  invested,
  level,
});
const seed = (
  tile: number,
  cash = 40000,
  districts: Save["chenxi"]["districts"] = {},
) =>
  withShadow(
    { ...city, chenxi: { ...city.chenxi, districts } },
    { active: true, tile, cash },
  );
function awake(save: Save, clues = 0) {
  return {
    ...save,
    chenxi: {
      ...save.chenxi,
      clues,
      beastSeq: 1,
      beast: { id: "b1", species: "shuoxin" as const, level: 1, xp: 0 },
      story: { ...save.chenxi.story, awakened: true },
    },
  };
}

it("用注入的骰子走分岔與起點，維持回合數", () => {
  expect(shadowTurn(city, [1, 1])).toBeNull();
  expect(shadowTurn({ ...seed(11), turn: 60 }, [1, 1])).toBeNull();
  expect(shadowTurn(seed(11), [1, 1], () => 0)?.path).toEqual([11, 12, 13]);
  expect(shadowTurn(seed(11), [1, 1], () => 0.99)?.path).toEqual([11, 12, 48]);
  expect(shadowTurn(seed(46), [1, 1])?.save).toMatchObject({
    turn: 0,
    chenxi: { shadow: { tile: 0, previousTile: 47, cash: 41000 } },
  });
  expect(shadowTurn(seed(47, 0), [1, 1])?.save.chenxi.shadow.cash).toBe(200);
});

it("依同區持有量判斷買地及加蓋門檻", () => {
  expect(shadowTurn(seed(2, 25000), [1, 1])?.save.chenxi.districts[4]).toEqual(
    property("shadow"),
  );
  expect(
    shadowTurn(seed(2, 24999), [1, 1])?.save.chenxi.districts[4],
  ).toBeUndefined();
  expect(
    shadowTurn(seed(2, 20000, { 1: property("shadow") }), [1, 1])?.save.chenxi
      .districts[4],
  ).toEqual(property("shadow"));
  expect(
    shadowTurn(seed(2, 30000, { 4: property("shadow") }), [1, 1])?.save.chenxi
      .districts[4],
  ).toEqual(property("shadow", 40000, 2));
  expect(
    shadowTurn(seed(2, 29999, { 4: property("shadow") }), [1, 1])?.save.chenxi
      .districts[4],
  ).toEqual(property("shadow"));
  expect(
    shadowTurn(
      seed(2, 25000, {
        1: property("shadow"),
        4: property("shadow"),
        7: property("shadow"),
      }),
      [1, 1],
    )?.save.chenxi.districts[4],
  ).toEqual(property("shadow", 40000, 2));
});

it("依職業算過路費，現金不足先賣較便宜的街區，付清現有現金", () => {
  const save = withShadow(
    seed(2, 0, {
      1: property("shadow", 3000),
      4: property("player", 40000, 3),
      7: property("shadow", 1000),
    }),
    { job: "房仲" },
  );
  save.chenxi.job = "律師";
  expect(toll(save, 4, undefined, "房仲")).toBe(72000);
  const result = shadowTurn(save, [1, 1], () => 0)!;
  expect(result.save.cash - save.cash).toBe(4000);
  expect(result.save.chenxi.debt).toBe(0);
  expect(result.save.chenxi.shadow.cash).toBe(0);
  expect(Object.keys(result.save.chenxi.districts)).toEqual(["4"]);
  const smaller = seed(2, 0, {
    1: property("shadow", 4000),
    4: property("player", 5000),
    7: property("shadow", 1000),
  });
  expect(
    Object.keys(shadowTurn(smaller, [1, 1])!.save.chenxi.districts),
  ).toEqual(["4"]);
});

it("每回合一次強制收購，支付玩家並保留等級", () => {
  const save = seed(2, 74000, { 4: property("player", 20000, 2) });
  const result = shadowTurn(save, [1, 1], () => 0.49)!;
  expect(result.buyout?.price).toBe(40000);
  expect(result.save.cash - save.cash).toBe(64000);
  expect(result.save.chenxi.districts[4]).toEqual(property("shadow", 40000, 2));
  expect(shadowTurn(save, [1, 1], () => 0.5)?.buyout).toBeUndefined();
  expect(
    shadowTurn(seed(2, 73999, save.chenxi.districts), [1, 1], () => 0)?.buyout,
  ).toBeUndefined();
});

it("領薪、升降級與轉職", () => {
  const save = seed(0);
  expect(shadowTurn(save, [1, 1], () => 0)?.save.chenxi.shadow).toMatchObject({
    cash: 46000,
    jobLevel: 2,
  });
  expect(
    shadowTurn(withShadow(save, { jobLevel: 2 }), [1, 1], () => 0.9)?.save
      .chenxi.shadow,
  ).toMatchObject({ cash: 52000, jobLevel: 1 });
  expect(
    shadowTurn(withShadow(save, { jobLevel: 3 }), [1, 1], () => 0)?.save.chenxi
      .shadow,
  ).toMatchObject({ cash: 76000, jobLevel: 1, job: "保全" });
});

it("玩家的科系不會提高影的升職機率", () => {
  const shadow = withShadow(seed(0), { job: "門市", jobLevel: 2 });
  const save = { ...shadow, major: "business" as const };
  for (const [draw, expected] of [
    [0.74, 2],
    [0.76, 2],
    [0.94, 1],
    [0.96, 1],
  ]) {
    expect(
      shadowTurn(save, [1, 1], () => draw)?.save.chenxi.shadow.jobLevel,
    ).toBe(expected);
  }
});

it("覺醒後派駐自有街區，收購時玩家靈獸回家", () => {
  const tile = 4;
  const save = { ...seed(tile - 2, 200000), turn: 20 };
  const lot = {
    id: "b21",
    species: "qingmang",
    owner: "player",
    xp: 0,
    level: 4,
    invested: 0,
  };
  expect(
    shadowTurn(save, [1, 1])?.save.chenxi.economy.lots[tile],
  ).toBeUndefined();
  expect(
    shadowTurn(awake(save), [1, 1])?.save.chenxi.economy.lots[tile],
  ).toEqual({
    ...lot,
    id: "b2",
    owner: "shadow",
    level: 8,
    invested: 4400,
  });
  const ready = awake(save);
  ready.chenxi.beastSeq = 21;
  ready.chenxi.districts = { [tile]: property("player") };
  ready.chenxi.economy = {
    ...ready.chenxi.economy,
    lots: { [tile]: lot },
    gear: {
      ...ready.chenxi.economy.gear,
      beastOwned: { "fang-1": 1, "claw-1": 1 },
      beastEquipped: { [lot.id]: "claw-1", b1: "fang-1" },
    },
  };
  const bought = shadowTurn(ready, [1, 1], () => 0)!;
  expect(bought.save.cash - save.cash).toBe(13200 + 40000);
  expect(bought.save.chenxi.economy.lots[tile]).toMatchObject({
    owner: "shadow",
    id: "b22",
    invested: 4400,
    level: 8,
  });
  expect(bought.save.chenxi.economy.beastHouse).toContainEqual({
    id: lot.id,
    species: lot.species,
    level: lot.level,
    xp: lot.xp,
  });
  expect(bought.save.chenxi.districts[tile].owner).toBe("shadow");
  expect(bought.save.chenxi.economy.gear.beastEquipped).toEqual({
    b1: "fang-1",
  });
  expect(bought.save.chenxi.economy.gear.beastOwned).toEqual(
    ready.chenxi.economy.gear.beastOwned,
  );
  expect(shadowTurn(ready, [1, 1], () => 1)?.buyout).toBeUndefined();
});

it("把玩家的街區與駐守加成過路費及收購款給影", () => {
  const save = { ...seed(0, 40000, { 4: property("shadow") }), cash: 100000 };
  const toll = settleRivalToll(save, 4);
  expect(creditRival(toll.save, "shadow", toll.amount).chenxi.shadow.cash).toBe(
    44000,
  );
  const purchase = buyOutRival(save, 4)!;
  expect(
    creditRival(purchase.save, "shadow", purchase.price).chenxi.shadow.cash,
  ).toBe(80000);
  save.chenxi.economy = {
    ...save.chenxi.economy,
    lots: {
      4: { id: "b22", ...property("shadow", 0), species: "qingmang", xp: 0 },
    },
  };
  const paid = settleRivalToll(save, 4);
  expect(paid.amount).toBe(4100);
  expect(creditRival(paid.save, "shadow", paid.amount).chenxi.shadow.cash).toBe(
    44100,
  );
  const bought = buyOutRival(save, 4)!;
  expect(bought.save.chenxi.economy.lots[4]).toBeUndefined();
  expect(
    creditRival(bought.save, "shadow", bought.price).chenxi.shadow.cash,
  ).toBe(80000);
  expect(creditRival(save, "other", 500)).toBe(save);
});

it("同格對決須覺醒，同回合只打一場，依等級進化", () => {
  expect(canDuelShadow(seed(0))).toBe(false);
  const save = awake(seed(0));
  expect(canDuelShadow(save)).toBe(true);
  expect(canDuelShadow(withShadow(save, { lastDuelTurn: 0 }))).toBe(false);
  for (const [turn, level, name] of [
    [0, 2, "閃稜"],
    [32, 12, "雷環"],
    [72, 26, "霆冕"],
    [200, 30, "霆冕"],
  ] as const) {
    const enemy = shadowEnemy({ ...save, turn });
    expect(enemy).toMatchObject({ name: "影", species: "shanleng", level });
    expect(beastStats("shanleng", enemy.level).name).toBe(name);
  }
});

it("勝利給線索或現金，敗北轉交扣款，逃走只記次數", () => {
  const save = awake(seed(0));
  const clue = settleShadowDuel(save, "win", 0);
  expect(clue.save.chenxi).toMatchObject({
    clues: 1,
    shadow: { wins: 1, duels: 1, cash: 40000 },
  });
  expect(clue.scenes.map(({ id }) => id)).toEqual(["clue1", "visit"]);
  const cash = settleShadowDuel(awake(save, 3), "win", 0);
  expect(cash.cash).toBe(8000);
  expect(cash.save.cash).toBe(save.cash + 8000);
  expect(cash.save.chenxi.shadow.cash).toBe(32000);
  expect(settleShadowDuel(save, "loss", 1200).save.chenxi.shadow).toMatchObject(
    { cash: 41200, losses: 1, duels: 1 },
  );
  const escaped = settleShadowDuel(save, "escape", 0);
  expect(escaped.save.cash).toBe(save.cash);
  expect(escaped.save.chenxi.shadow).toMatchObject({
    cash: 40000,
    duels: 1,
    lastDuelTurn: 0,
    line: 1,
  });
});

it.each([
  [{}, "duel-reveal", "duel-win", "duel-loss", false],
  [{ duels: 1, line: 5 }, "duel-open", "duel-win", "duel-loss", false],
  [{ duels: 2, wins: 2 }, "waver-open", "waver-win", "waver-loss", true],
  [
    { duels: 3, wins: 2, losses: 1, wavered: true },
    "after-open",
    "after-win",
    "after-loss",
    false,
  ],
] as const)("對決台詞輪換 %j", (shadow, open, win, loss, waver) => {
  const lines = shadowDialogue(withShadow(city, shadow));
  expect([lines.open.id, lines.win.id, lines.loss.id, lines.waver]).toEqual([
    open,
    win,
    loss,
    waver,
  ]);
  if (open === "duel-open")
    expect(lines.open.lines[0]).toMatchObject({
      text: "手腳快一點。我時間不多。",
    });
  if (open === "after-open")
    expect([lines.win.lines.length, lines.loss.lines.length]).toEqual([2, 2]);
});
