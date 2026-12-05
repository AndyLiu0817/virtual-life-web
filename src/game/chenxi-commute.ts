import { drawBattleCard } from "../data/battle-cards";
import { commuteRewards, commuteRush as rules } from "../data/chenxi-story";
import { boostActivityReward, changeValue } from "./deities";
import type { Save } from "./saves";

export type Move = -1 | 0 | 1;
export type Tier = "S" | "A" | "B" | "C";
type Obstacle = { lane: number; type: "walker" | "scooter"; position: number };

export function createRun(seed: number) {
  return {
    seed: seed >>> 0,
    elapsed: 0,
    carry: 0,
    lane: rules.startLane,
    score: 0,
    nextSpawn: rules.spawnIntervalMs.start,
    stunUntil: 0,
    safeUntil: 0,
    obstacles: [] as Obstacle[],
  };
}

export type Run = ReturnType<typeof createRun>;

function roll(seed: number) {
  return (Math.imul(seed, 1664525) + 1013904223) >>> 0;
}

function tick(state: Run): Run {
  const elapsed = state.elapsed + rules.tickMs;
  const { lane } = state;
  let { seed, nextSpawn, score, stunUntil, safeUntil } = state;
  const incoming = [...state.obstacles];
  if (elapsed >= nextSpawn) {
    seed = roll(seed);
    const type = seed / 2 ** 32 < rules.walker.chance ? "walker" : "scooter";
    seed = roll(seed);
    incoming.push({
      type,
      lane: Math.floor((seed / 2 ** 32) * rules.lanes),
      position: 0,
    });
    const { start, end } = rules.spawnIntervalMs;
    nextSpawn += start + (end - start) * (elapsed / rules.durationMs);
  }

  const obstacles: Obstacle[] = [];
  for (const obstacle of incoming) {
    const position =
      obstacle.position + (rules[obstacle.type].speed * rules.tickMs) / 1000;
    if (
      obstacle.lane === lane &&
      elapsed >= safeUntil &&
      obstacle.position < rules.playerPosition &&
      position >= rules.playerPosition
    ) {
      score = Math.max(0, score - rules.hitPenalty);
      stunUntil = elapsed + rules.stunMs;
      safeUntil = stunUntil + rules.invulnerableMs;
    } else if (position >= 1) {
      score += 1;
    } else {
      obstacles.push({ ...obstacle, position });
    }
  }
  return {
    ...state,
    elapsed,
    seed,
    lane,
    score,
    nextSpawn,
    stunUntil,
    safeUntil,
    obstacles,
  };
}

export function step(state: Run, dtMs: number, input: Move = 0): Run {
  if (state.elapsed >= rules.durationMs) return state;
  const lane =
    state.elapsed < state.stunUntil
      ? state.lane
      : Math.max(0, Math.min(rules.lanes - 1, state.lane + input));
  let next = { ...state, carry: state.carry + dtMs, lane };
  while (next.carry >= rules.tickMs && next.elapsed < rules.durationMs)
    next = tick({ ...next, carry: next.carry - rules.tickMs });
  return next;
}

export function tierOf(score: number): Tier {
  if (score >= rules.tiers.S) return "S";
  if (score >= rules.tiers.A) return "A";
  if (score >= rules.tiers.B) return "B";
  return "C";
}

export function settleCommute(save: Save, tier: Tier, random = Math.random) {
  const reward = commuteRewards[tier];
  const scale =
    save.chenxi.job === commuteRewards.jobDouble
      ? commuteRewards.jobMultiplier
      : 1;
  const cash = boostActivityReward(save, reward.cash * scale);
  const fitness = changeValue(
    save,
    "fitness",
    boostActivityReward(save, reward.fitness * scale),
  );
  const card = reward.card ? drawBattleCard(random) : null;
  return {
    cash,
    fitness: fitness.change.amount,
    card,
    save: {
      ...fitness.save,
      cash: save.cash + cash,
      chenxi: card
        ? { ...save.chenxi, hand: [...save.chenxi.hand, card] }
        : save.chenxi,
    },
  };
}
