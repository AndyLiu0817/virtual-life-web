import { cityMinigameRules } from "../../data/chenxi-city-minigames";
import {
  clamp,
  distance,
  integer,
  ramp,
  roll,
  type Point,
  type RunClock,
  type Viewport,
} from "./core";

const rules = cityMinigameRules.window;
type Dirt = Point & { sprite: number; rubbed: number };
type Debris = { x: number; at: number; sprite: number; hit: boolean };

export function windowRun(clock: RunClock) {
  const state = {
    ...clock,
    id: "window" as const,
    dirt: [] as Dirt[],
    debris: [] as Debris[],
    refill: [] as number[],
    nextFall: rules.spawnMs[0] as number,
    safeUntil: 0,
    pointer: null as Point | null,
  };
  for (let i = 0; i < rules.initialLimit; i++) spawnDirt(state);
  return state;
}
export type WindowRun = ReturnType<typeof windowRun>;

function spawnDirt(state: WindowRun) {
  const candidates = Array.from({ length: 12 }, () => ({
    x: 0.16 + roll(state) * 0.68,
    y: 0.24 + roll(state) * 0.58,
  }));
  const available = candidates.find((p) =>
    state.dirt.every(
      (dirt) => distance(p, dirt, state.viewport) > rules.dirtRadius * 2,
    ),
  );
  if (available)
    state.dirt.push({ ...available, sprite: integer(state, 1, 3), rubbed: 0 });
}

export function debrisPoint(item: Debris, elapsed: number): Point {
  return {
    x: item.x,
    y: 0.13 + 0.85 * clamp((elapsed - item.at) / rules.fallMs),
  };
}

// Length of a pointer segment inside the stain or falling object's hit circle.
function lengthInside(
  from: Point,
  to: Point,
  center: Point,
  radius: number,
  { width, height }: Viewport,
) {
  const x = (from.x - center.x) * width;
  const y = (from.y - center.y) * height;
  const dx = (to.x - from.x) * width;
  const dy = (to.y - from.y) * height;
  const a = dx * dx + dy * dy;
  if (!a) return 0;
  const b = x * dx + y * dy;
  const discriminant = b * b - a * (x * x + y * y - radius * radius);
  if (discriminant <= 0) return 0;
  const root = Math.sqrt(discriminant);
  return (clamp((-b + root) / a) - clamp((-b - root) / a)) * Math.sqrt(a);
}

function hitDebris(state: WindowRun, point: Point, from = point) {
  if (state.elapsed < state.safeUntil) return;
  const item = state.debris.find((item) => {
    if (item.hit || state.elapsed < item.at) return false;
    const center = debrisPoint(item, state.elapsed);
    return (
      distance(point, center, state.viewport) < rules.hitRadius ||
      lengthInside(from, point, center, rules.hitRadius, state.viewport) > 0
    );
  });
  if (!item) return;
  item.hit = true;
  state.score = Math.max(0, state.score - rules.hitPenalty);
  state.safeUntil = state.elapsed + rules.safeMs;
}

export function wipe(state: WindowRun, point: Point | null) {
  const from = state.pointer;
  state.pointer = point;
  if (!point) return;
  hitDebris(state, point, from ?? point);
  if (!from) return;
  state.dirt = state.dirt.filter((dirt) => {
    dirt.rubbed += lengthInside(
      from,
      point,
      dirt,
      rules.dirtRadius,
      state.viewport,
    );
    if (dirt.rubbed < rules.cleanPx) return true;
    state.score += rules.points;
    state.refill.push(state.elapsed + rules.refillMs);
    return false;
  });
}

export function windowTick(state: WindowRun) {
  state.refill = state.refill.filter((time) => time > state.elapsed);
  const limit =
    state.elapsed < rules.changeMs ? rules.initialLimit : rules.lateLimit;
  const missing = limit - state.dirt.length - state.refill.length;
  for (let i = 0; i < missing; i++) spawnDirt(state);
  if (state.elapsed + rules.warningMs >= state.nextFall) {
    state.debris.push({
      x: 0.16 + roll(state) * 0.68,
      at: state.nextFall,
      sprite: integer(state, 4, 6),
      hit: false,
    });
    state.nextFall += ramp(state, rules.spawnMs);
  }
  state.debris = state.debris.filter(
    ({ at }) => at + rules.fallMs > state.elapsed,
  );
  if (state.pointer) hitDebris(state, state.pointer);
}
