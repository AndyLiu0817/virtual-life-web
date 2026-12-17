import { describe, expect, it } from "vitest";
import {
  cityMinigameIds,
  cityMinigameRules,
  type NewCityMinigameId,
} from "../src/data/chenxi-city-minigames";
import { commuteRewards } from "../src/data/chenxi-story";
import {
  applyCityInput,
  advanceCityRun,
  startCityRun,
  type CityInput,
  type CityRun,
} from "../src/game/chenxi-city-minigames";
import {
  durationMs,
  pickCityMinigame,
  remaining,
  tierOf,
} from "../src/game/chenxi-city-minigames/core";
import {
  edgeKey,
  shortestPath,
  tripPoints,
} from "../src/game/chenxi-city-minigames/taxi";
import { prizes, ringPoints } from "../src/game/chenxi-city-minigames/ringtoss";
import { settleCommute } from "../src/game/chenxi-commute";
import { enterChenxi } from "../src/game/chenxi";
import { createSave, importSave, tutorialDefaults } from "../src/game/saves";

const phone = { width: 390, height: 844 };
const desktop = { width: 1280, height: 800 };
type Run<Id> = Extract<CityRun, { id: Id }>;
const start = <Id extends NewCityMinigameId>(
  id: Id,
  seed = 0,
  viewport = phone,
) => startCityRun(id, seed, viewport) as Run<Id>;
const advance = <Id extends NewCityMinigameId>(run: Run<Id>, ms: number) =>
  advanceCityRun(run, ms) as Run<Id>;
const input = <Id extends NewCityMinigameId>(run: Run<Id>, action: CityInput) =>
  applyCityInput(run, action) as Run<Id>;
const initial = enterChenxi(
  createSave({
    name: "晨曦玩家",
    gender: "girl",
    birthday: { month: 3, day: 14 },
    bloodType: "A",
  }),
);

describe("晨曦市小遊戲池", () => {
  it("九款等機率，以舊存檔相容的紀錄排除上一款", () => {
    expect(cityMinigameIds).toEqual([
      "commute",
      "delivery",
      "stock",
      "photo",
      "boba",
      "taxi",
      "window",
      "docs",
      "ringtoss",
    ]);
    for (const previous of [undefined, ...cityMinigameIds]) {
      const counts = new Map();
      for (let i = 0; i < 720; i++) {
        const id = pickCityMinigame(previous, () => (i + 0.5) / 720);

        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
      const size = previous ? 8 : 9;
      expect(counts.size).toBe(size);
      expect(counts.has(previous)).toBe(false);
      expect([...counts.values()]).toEqual(Array(size).fill(720 / size));
    }
    const legacy = JSON.parse(JSON.stringify(initial));
    delete legacy.tutorial.cityGame;
    delete legacy.chenxi.lastGame;
    const loaded = importSave(JSON.stringify(legacy));
    expect(loaded.chenxi.lastGame).toBeUndefined();
    expect(loaded.tutorial.cityGame).toBe(false);
    loaded.chenxi.lastGame = "delivery";
    expect(importSave(JSON.stringify(loaded)).chenxi.lastGame).toBe("delivery");
    expect(tutorialDefaults().cityGame).toBe(false);
  });
});

for (const id of Object.keys(cityMinigameRules) as NewCityMinigameId[]) {
  describe(id, () => {
    it("包含剛好達標的分數，並使用與打卡衝刺相同的獎勵", () => {
      const { tiers } = cityMinigameRules[id];
      for (const [score, grade] of [
        [tiers.S, "S"],
        [tiers.S - 1, "A"],
        [tiers.A, "A"],
        [tiers.A - 1, "B"],
        [tiers.B, "B"],
        [tiers.B - 1, "C"],
        [0, "C"],
      ] as const) {
        const tier = tierOf(score, tiers);
        expect(tier).toBe(grade);
        const reward = settleCommute(initial, tier, () => 0);
        expect(reward.cash).toBe(commuteRewards[grade].cash);
        expect(reward.fitness).toBe(commuteRewards[grade].fitness);
        expect(Boolean(reward.card)).toBe(Boolean(commuteRewards[grade].card));
        const pro = {
          ...initial,
          chenxi: { ...initial.chenxi, job: commuteRewards.jobDouble },
        };
        expect(settleCommute(pro, tier, () => 0)).toMatchObject({
          cash: reward.cash * 2,
          fitness: reward.fitness * 2,
        });
      }
      expect(settleCommute(initial, commuteRewards.skip).cash).toBe(
        commuteRewards.B.cash,
      );
    });

    it("固定時間步、可重播且結束後保持狀態", () => {
      // Keep docs from forfeiting time in this test, which measures the normal 30 s clock.
      const run = start(id);
      if (run.id === "docs") run.deadline = durationMs + 1;
      const original = structuredClone(run);
      const almost = advance(run, durationMs - 25);
      expect(remaining(almost)).toBe(25);
      const done = advance(almost, 25);
      expect(done.elapsed).toBe(durationMs);
      expect(advance(run, durationMs)).toEqual(done);
      expect(advance(done, 5000)).toBe(done);
      expect(input(done, { kind: "shutter" })).toBe(done);
      expect(run).toEqual(original);
    });
  });
}

it("外送收完五餐加分，撞車扣分、清除連擊並有暈眩與保護", () => {
  let run = start("delivery");
  for (let i = 0; i < 5; i++) {
    run.objects = [{ lane: 1, y: 0.8, car: false, sprite: 5 }];
    run = advance(run, 25);
  }
  expect(run.score).toBe(13);
  run.objects = [{ lane: 1, y: 0.8, car: true, sprite: 2 }];
  run = advance(run, 25);
  expect(run).toMatchObject({
    score: 11,
    streak: 0,
    stunUntil: 750,
    safeUntil: 1750,
  });
  expect(input(run, { kind: "lane", direction: 1 }).lane).toBe(1);
  run.score = 0;
  run.elapsed = run.safeUntil;
  run.objects = [{ lane: 1, y: 0.8, car: true, sprite: 3 }];
  expect(advance(run, 25).score).toBe(0);
});

it("股市單一持股、累計價差、四捨五入並在時間到自動賣出", () => {
  let run = input(start("stock"), { kind: "trade", side: "buy" });
  run.price = 90;
  run = input(run, { kind: "trade", side: "buy" });
  expect(run.bought).toBe(100);
  run = input(run, { kind: "trade", side: "sell" });
  expect(run).toMatchObject({ profit: -10, score: 0, bought: null });
  run = input(run, { kind: "trade", side: "buy" });
  run.price = 127.6;
  run = input(run, { kind: "trade", side: "sell" });
  expect(run.score).toBe(28);
  run = input(run, { kind: "trade", side: "buy" });
  run.elapsed = 29_975;
  const done = advance(run, 25);
  expect(done.bought).toBeNull();
  expect(done.profit).toBeCloseTo(run.profit + done.price - run.price);
});

it("抓拍區分完美、成功、拍錯和錯過，命中換題", () => {
  const run = start("photo");
  run.crowd = [
    {
      pose: run.target,
      start: 0,
      duration: 4500,
      windows: [{ start: 500, end: 1400 }],
      reverse: false,
      lane: 0,
    },
  ];
  const shoot = (elapsed: number, score = 0) =>
    input({ ...run, elapsed, score }, { kind: "shutter" });
  expect(shoot(950)).toMatchObject({ score: 3, feedback: "完美 ＋3" });
  expect(shoot(550)).toMatchObject({ score: 2, feedback: "成功 ＋2" });
  expect(shoot(200, 3).score).toBe(2);
  expect(shoot(200).score).toBe(0);
  expect(shoot(950).target).not.toBe(run.target);
  expect(advance({ ...run, elapsed: 1375 }, 25)).toMatchObject({
    score: 0,
    feedback: "錯過",
  });
});

it("調飲依序選，做錯重做同杯，第四杯加冰量", () => {
  let run = start("boba");
  const ingredient = (group: number, choice: number) => {
    run = input(run, { kind: "ingredient", group, choice });
  };
  const first = run.order;
  ingredient(0, first[0]);
  ingredient(0, first[1]);
  expect(run).toMatchObject({ score: 0, step: 0, order: first });
  for (let i = 0; i < 3; i++) {
    const order = run.order;
    ingredient(0, order[0]);
    ingredient(1, order[1]);
  }
  expect(run).toMatchObject({ score: 12, cups: 3 });
  expect(run.order).toHaveLength(3);
  ingredient(2, run.order[2]);
  expect(run.score).toBe(11);
  run = advance(run, 4025);
  run.order.forEach((choice, group) => ingredient(group, choice));
  expect(run.score).toBe(14);
});

it("計程車兩張圖都有六段以上的最短路與全程暢通的路，三種送達分數", () => {
  for (const viewport of [phone, desktop]) {
    for (let seed = 0; seed < 128; seed++) {
      const run = start("taxi", seed, viewport);
      expect(
        shortestPath(run.edges, run.start, run.goal).length,
      ).toBeGreaterThanOrEqual(7);
      const safe = shortestPath(
        run.edges,
        run.start,
        run.goal,
        new Set(Object.keys(run.roads)),
      );
      expect(safe[0]).toBe(run.start);
      expect(safe.at(-1)).toBe(run.goal);
    }
  }
  const path = [0, 1, 2, 3, 4, 5, 6];
  expect(tripPoints(path, 6, {})).toBe(5);
  expect(tripPoints([...path, 7, 8], 6, {})).toBe(3);
  expect(tripPoints(path, 6, { [edgeKey(2, 3)]: "traffic" })).toBe(1);
  expect(tripPoints(path, 6, { [edgeKey(2, 3)]: "construction" })).toBe(1);
});

it("計程車可沿相鄰路口繞行，拖回前一點會撤銷一段", () => {
  let run: Run<"taxi"> = {
    ...start("taxi"),
    start: 0,
    goal: 4,
    path: [0],
    edges: [
      [0, 1],
      [1, 2],
      [2, 0],
      [2, 4],
    ],
  };
  expect(input(run, { kind: "route", node: 4 }).path).toEqual([0]);
  for (const node of [1, 2, 0]) run = input(run, { kind: "route", node });
  expect(run.path).toEqual([0, 1, 2, 0]);
  run = input(run, { kind: "route", node: 2 });
  expect(run.path).toEqual([0, 1, 2]);
  expect(input(run, { kind: "depart", canceled: false }).path).toEqual([0]);
  run = input(run, { kind: "route", node: 4 });
  expect(input(run, { kind: "depart", canceled: false }).driving).toBe(true);
});

it("擦窗累積擦拭距離、補貨，且掉落物只在按住時扣一次", () => {
  let run = start("window");
  run.dirt = [{ x: 0.5, y: 0.5, sprite: 1, rubbed: 0 }];
  const wipe = (x: number, y = 0.5) => {
    run = input(run, { kind: "wipe", point: { x, y } });
  };
  wipe(0.3);
  wipe(0.7);
  expect(run.dirt[0].rubbed).toBeCloseTo(64);
  wipe(0.3);
  expect(run.score).toBe(2);
  expect(run.refill).toEqual([600]);
  run.score = 6;
  run = input(run, { kind: "wipe", point: null });
  run.debris = [{ x: 0.5, at: 0, sprite: 4, hit: false }];
  run = advance(run, 25);
  expect(run.score).toBe(6);
  wipe(0.5, 0.15);
  expect(run.score).toBe(4);
  run = advance(run, 500);
  wipe(0.5, 0.44);
  expect(run.score).toBe(4);
  run.score = 1;
  run.debris.push({ x: 0.5, at: run.elapsed, sprite: 5, hit: false });
  wipe(0.5, 0.13);
  expect(run.score).toBe(0);
});

it("文件放對、放錯、逾時與放在資料夾外", () => {
  const run = start("docs");
  const sort = (folder: number | null, state = run) =>
    input(state, { kind: "sort", folder, serial: state.serial });
  const correct = sort(run.category);
  expect(correct.score).toBe(2);
  expect(sort(null, correct)).toEqual(correct);
  const wrong = sort(1 - correct.category, correct);
  expect(wrong).toMatchObject({ score: 1, penaltyMs: 2000 });
  const late = advance(wrong, wrong.deadline);
  expect(late).toMatchObject({ score: 0, penaltyMs: 4000 });
  expect(sort(1 - late.category, late).score).toBe(0);
});

it("套圈三排、蓄力往返、飛行中不計分並限制出手間隔", () => {
  for (const viewport of [phone, desktop]) {
    for (const prize of prizes(viewport))
      expect(ringPoints(prize, viewport)).toBe([2, 3, 5][prize.row]);
    expect(ringPoints({ x: 0.5, y: 0.98 }, viewport)).toBe(0);
  }
  const charge = input(start("ringtoss"), { kind: "charge", aim: 0.5 });
  const flying = input(advance(charge, 425), {
    kind: "throw",
    canceled: false,
  });
  expect(flying.rings).toHaveLength(1);
  expect(flying.score).toBe(0);
  expect(input(flying, { kind: "charge", aim: 0.5 }).pressedAt).toBeNull();
  const landed = advance(flying, 600);
  expect(landed.rings).toHaveLength(0);
  expect(landed.score).toBe(ringPoints(flying.rings[0].end, phone));
});
