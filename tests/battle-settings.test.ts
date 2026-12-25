import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  battleSpeed,
  battleTimerEnabled,
  setBattleSpeed,
  setBattleTimerEnabled,
} from "../src/battle-settings";

const key = "virtual-life-web.battle";
const storage = new Map<string, string>();
beforeEach(() => {
  storage.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

it("沒有設定或舊設定時速度為 1×，沿用舊倒數設定", () => {
  expect(battleSpeed()).toBe(1);
  storage.set(key, '{"timer":false}');
  expect(battleSpeed()).toBe(1);
  expect(battleTimerEnabled()).toBe(false);
});

it("倒數與速度各自寫入時保留另一項", () => {
  storage.set(key, '{"timer":false}');
  setBattleSpeed(3);
  expect(JSON.parse(storage.get(key)!)).toEqual({ timer: false, speed: 3 });
  setBattleTimerEnabled(true);
  expect(battleSpeed()).toBe(3);
  expect(battleTimerEnabled()).toBe(true);
});

it.each(["{", '{"speed":"2"}', '{"speed":6}', "[]"])(
  "設定格式異常 %s 時使用 1×",
  (value) => {
    storage.set(key, value);
    expect(battleSpeed()).toBe(1);
  },
);
