import { cityMinigameRules } from "../../data/chenxi-city-minigames";
import {
  clamp,
  distance,
  lerp,
  portrait,
  roll,
  type Point,
  type RunClock,
  type Viewport,
} from "./core";

const rules = cityMinigameRules.ringtoss;
type Ring = { start: Point; end: Point; at: number; sprite: number };
export function ringtoss(clock: RunClock) {
  return {
    ...clock,
    id: "ringtoss" as const,
    pressedAt: null as number | null,
    aim: 0.5,
    nextThrow: 0,
    thrown: 0,
    rings: [] as Ring[],
    feedback: "",
    feedbackUntil: 0,
  };
}
export type RingToss = ReturnType<typeof ringtoss>;

export function prizeRows(viewport: Viewport) {
  return portrait(viewport) ? [0.738, 0.654, 0.567] : [0.755, 0.673, 0.588];
}

export function prizes(viewport: Viewport) {
  const [front, middle, back] = prizeRows(viewport);
  const spread = portrait(viewport) ? 0.135 : 0.082;
  return [
    { x: 0.5 - spread, y: front, sprite: 6, row: 0, name: "鴨" },
    { x: 0.5 + spread, y: front, sprite: 8, row: 0, name: "星星" },
    { x: 0.5, y: middle, sprite: 7, row: 1, name: "禮物" },
    { x: 0.5 - spread, y: back, sprite: 5, row: 2, name: "熊" },
    { x: 0.5 + spread, y: back, sprite: 4, row: 2, name: "火箭" },
  ];
}

export function ringPower(state: RingToss) {
  if (state.pressedAt === null) return 0;
  const phase = ((state.elapsed - state.pressedAt) / rules.sweepMs) % 2;
  return phase <= 1 ? phase : 2 - phase;
}

export function ringCharge(state: RingToss, aim: number) {
  if (state.elapsed < state.nextThrow || state.pressedAt !== null) return;
  state.pressedAt = state.elapsed;
  state.aim = clamp(aim, 0.28, 0.72);
}

export function ringRelease(state: RingToss, canceled: boolean) {
  if (state.pressedAt === null) return;
  const power = ringPower(state);
  state.pressedAt = null;
  if (canceled) return;
  const [front, , back] = prizeRows(state.viewport);
  const y = lerp(
    front,
    back - 0.035,
    (power - rules.minPower) / (1 - rules.minPower),
  );
  const end = { x: state.aim + (2 * roll(state) - 1) * rules.sideOffset, y };
  state.rings.push({
    start: { x: state.aim, y: 0.9 },
    end,
    at: state.elapsed,
    sprite: 1 + (state.thrown % 3),
  });
  state.thrown++;
  state.nextThrow = state.elapsed + rules.cooldownMs;
}

export function ringPosition(ring: Ring, elapsed: number) {
  const t = clamp((elapsed - ring.at) / rules.flyMs);
  return {
    x: lerp(ring.start.x, ring.end.x, t),
    y: lerp(ring.start.y, ring.end.y, t) - 0.25 * 4 * t * (1 - t),
  };
}

export function ringPoints(end: Point, viewport: Viewport) {
  if (end.y > prizeRows(viewport)[0] + 0.000001) return 0;
  const radius = rules.hitRadius * clamp(viewport.width / 600, 0.68, 1.25);
  const targets = prizes(viewport).map((prize) => ({
    prize,
    gap: distance(prize, end, viewport),
  }));
  const nearest = targets.sort((a, b) => a.gap - b.gap)[0];
  return nearest.gap <= radius ? rules.rowPoints[nearest.prize.row] : 0;
}

export function ringTick(state: RingToss) {
  state.rings = state.rings.filter((ring) => {
    if (state.elapsed - ring.at < rules.flyMs) return true;
    const points = ringPoints(ring.end, state.viewport);
    state.score += points;
    state.feedback = points ? `套中了 ＋${points}` : "沒套中";
    state.feedbackUntil = state.elapsed + 650;
    return false;
  });
}
