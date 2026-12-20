import { expect, it } from "vitest";
import { chenxiBoard } from "../src/data/chenxi-board";
import { commuteRewards, commuteRush as rules } from "../src/data/chenxi-story";
import { enterChenxi } from "../src/game/chenxi";
import {
  createRun,
  settleCommute,
  step,
  tierOf,
  type Move,
  type Tier,
} from "../src/game/chenxi-commute";
import { boostActivityReward } from "../src/game/deities";
import { createSave, type Save } from "../src/game/saves";

function run(seed: number, dodge: boolean) {
  let state = createRun(seed);
  while (state.elapsed < rules.durationMs) {
    const danger = state.obstacles.some(
      (obstacle) =>
        obstacle.lane === state.lane &&
        obstacle.position < rules.playerPosition &&
        obstacle.position +
          (rules[obstacle.type].speed * rules.tickMs) / 1000 >=
          rules.playerPosition,
    );
    const input: Move = dodge && danger ? (state.lane === 0 ? 1 : -1) : 0;
    state = step(state, rules.tickMs, input);
  }
  return state;
}

it("固定時間步可重現，移動能閃避障礙", () => {
  for (const tile of rules.tiles)
    expect(chenxiBoard.tiles[tile].kind).toBe("game");
  const idle = run(0, false);
  expect(idle).toEqual(run(0, false));
  expect(idle).toEqual(step(createRun(0), rules.durationMs));
  expect(tierOf(idle.score)).toBe("C");
  expect(tierOf(run(0, true).score)).toBe("S");
  expect(idle.elapsed).toBe(rules.durationMs);
  expect(rules.walker.chance + rules.scooter.chance).toBe(1);
  expect(createRun(0)).toMatchObject({
    lane: rules.startLane,
    nextSpawn: rules.spawnIntervalMs.start,
  });
  expect(
    step(createRun(0), rules.spawnIntervalMs.start - rules.tickMs).obstacles,
  ).toHaveLength(0);
  expect(
    step(createRun(0), rules.spawnIntervalMs.start).obstacles,
  ).toHaveLength(1);
});

it("撞擊扣分、暈眩、無敵與離場得分", () => {
  const initial = createRun(0);
  const obstacle = {
    type: "walker" as const,
    lane: initial.lane,
    position: rules.playerPosition - 0.001,
  };
  const hit = (score: number) =>
    step({ ...initial, score, obstacles: [obstacle] }, rules.tickMs);
  const state = hit(rules.hitPenalty + 1);
  expect(state.score).toBe(1);
  expect(hit(0).score).toBe(0);
  expect(state.stunUntil - state.elapsed).toBe(rules.stunMs);
  expect(state.safeUntil - state.stunUntil).toBe(rules.invulnerableMs);
  expect(
    step({ ...state, elapsed: state.stunUntil - rules.tickMs }, 0, -1).lane,
  ).toBe(initial.lane);
  expect(step({ ...state, elapsed: state.stunUntil }, 0, -1).lane).toBe(
    initial.lane - 1,
  );
  expect(
    step(
      {
        ...state,
        elapsed: state.safeUntil - 2 * rules.tickMs,
        obstacles: [obstacle],
      },
      rules.tickMs,
    ).score,
  ).toBe(1);
  expect(
    step(
      {
        ...state,
        elapsed: state.safeUntil - rules.tickMs,
        obstacles: [obstacle],
      },
      rules.tickMs,
    ).score,
  ).toBe(0);
  for (const type of ["walker", "scooter"] as const) {
    const passing = step(
      {
        ...initial,
        obstacles: [
          {
            type,
            lane: 0,
            position: 1 - (rules[type].speed * rules.tickMs) / 2000,
          },
        ],
      },
      rules.tickMs,
    );
    expect(passing.score).toBe(1);
  }
});

it("評等邊界與獎勵，職業加倍後才套用神祇，卡片張數固定", () => {
  for (const [threshold, higher, lower] of [
    [rules.tiers.S, "S", "A"],
    [rules.tiers.A, "A", "B"],
    [rules.tiers.B, "B", "C"],
  ] as const) {
    expect(tierOf(threshold)).toBe(higher);
    expect(tierOf(threshold - 1)).toBe(lower);
  }
  const city = enterChenxi(
    createSave({
      name: "旅人",
      gender: "boy",
      birthday: { month: 1, day: 1 },
      bloodType: "A",
    }),
  );
  const cashByTier: Record<Tier, number> = { S: 9000, A: 6000, B: 3000, C: 0 };
  for (const tier of ["S", "A", "B", "C"] as Tier[]) {
    const result = settleCommute(city, tier, () => 0);
    const reward = commuteRewards[tier];
    expect(result.save.cash - city.cash).toBe(cashByTier[tier]);
    expect(result.save.stats.fitness - city.stats.fitness).toBe(reward.fitness);
    expect(result.save.chenxi.hand).toHaveLength(
      city.chenxi.hand.length + reward.card,
    );
  }
  expect(commuteRewards.skip).toBe("B");
  const esports: Save = {
    ...city,
    deity: { id: "guard-lion", remainingTurns: 1 },
    chenxi: { ...city.chenxi, job: commuteRewards.jobDouble },
  };
  const reward = commuteRewards.S;
  const result = settleCommute(esports, "S", () => 0.2);
  expect(result.cash).toBe(boostActivityReward(esports, 18000));
  expect(result.fitness).toBe(
    boostActivityReward(esports, reward.fitness * commuteRewards.jobMultiplier),
  );
  expect(result.save.chenxi.hand).toHaveLength(
    esports.chenxi.hand.length + reward.card,
  );
  expect(
    settleCommute(
      { ...esports, stats: { ...esports.stats, fitness: 9998 } },
      "S",
    ).save.stats.fitness,
  ).toBe(9999);
});
