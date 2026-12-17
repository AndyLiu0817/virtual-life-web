import {
  cityGameTiming,
  cityMinigameIds,
  type CityMinigameId,
} from "../../data/chenxi-city-minigames";
import type { Tier } from "../chenxi-commute";

export type Point = { x: number; y: number };
export type Viewport = { width: number; height: number };
export type RunClock = {
  seed: number;
  elapsed: number;
  carry: number;
  penaltyMs: number;
  score: number;
  viewport: Viewport;
};

export const { durationMs, tickMs } = cityGameTiming;

export function pickCityMinigame(
  last: CityMinigameId | null | undefined,
  random = Math.random,
) {
  const eligible = cityMinigameIds.filter((id) => id !== last);
  return eligible[Math.floor(random() * eligible.length)];
}

export function tierOf(
  score: number,
  tiers: Record<"S" | "A" | "B", number>,
): Tier {
  if (score >= tiers.S) return "S";
  if (score >= tiers.A) return "A";
  if (score >= tiers.B) return "B";
  return "C";
}

export function clock(seed: number, viewport: Viewport): RunClock {
  return {
    seed: seed >>> 0,
    elapsed: 0,
    carry: 0,
    penaltyMs: 0,
    score: 0,
    viewport: { ...viewport },
  };
}

// The model only draws randomness from its private draft.
export function roll(state: RunClock) {
  state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
  return state.seed / 2 ** 32;
}

export function integer(state: RunClock, min: number, max: number) {
  return min + Math.floor(roll(state) * (max - min + 1));
}

export function clamp(value: number, min = 0, max = 1) {
  return Math.max(min, Math.min(value, max));
}

export function lerp(from: number, to: number, fraction: number) {
  return from + (to - from) * fraction;
}

export function ramp(state: RunClock, [from, to]: readonly [number, number]) {
  return lerp(from, to, state.elapsed / durationMs);
}

export function remaining(state: RunClock) {
  return Math.max(0, durationMs - state.elapsed - state.penaltyMs);
}

export function portrait({ width, height }: Viewport) {
  return height >= width;
}

export function distance(a: Point, b: Point, { width, height }: Viewport) {
  return Math.hypot((a.x - b.x) * width, (a.y - b.y) * height);
}

// Matches CSS object-fit: cover with a centered picture.
export function backgroundPoint(point: Point, viewport: Viewport): Point {
  const aspect = portrait(viewport) ? 9 / 16 : 16 / 9;
  const { width, height } = viewport;
  return {
    x: 0.5 + (point.x - 0.5) * Math.max(1, (height * aspect) / width),
    y: 0.5 + (point.y - 0.5) * Math.max(1, width / aspect / height),
  };
}
