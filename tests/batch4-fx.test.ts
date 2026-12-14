// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  battleElementArt,
  playCritical,
  playDodge,
  playElementHit,
  playHeal,
  playSpecialEffect,
  playVictory,
} from "../src/battle-fx";
import {
  playBeastAway,
  playMirror,
  pulseShield,
  showClosure,
  showLost,
  showRentUp,
  showShield,
} from "../src/map-card-fx";

const ns = "http://www.w3.org/2000/svg";
const frames: Keyframe[][] = [];
let reduce = true;

beforeEach(() => {
  reduce = true;
  frames.length = 0;
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduced-motion") && reduce,
    addEventListener() {},
    removeEventListener() {},
  }));
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value: (keyframes: Keyframe[]) => {
      frames.push(keyframes);
      return { finished: new Promise(() => {}), cancel: vi.fn() };
    },
  });
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "animate");
});

function boardTarget(pawn: boolean) {
  const svg = document.createElementNS(ns, "svg");
  const target = document.createElementNS(ns, "g");
  if (pawn) target.classList.add("board-pawn");
  target.getBBox = () => ({ width: 90 }) as DOMRect;
  svg.append(target);
  document.body.append(svg);
  return target;
}

test.each([
  ["shield", true, 7, showShield],
  ["mirror", true, 2, (el: SVGGElement) => playMirror(el, "left")],
  ["closure", false, 2, showClosure],
  ["rentup", false, 7, (el: SVGGElement) => showRentUp([el])],
  ["lost", true, 6, showLost],
  ["beastaway", false, 1, playBeastAway],
] as const)("%s 建立靜態圖層，stop 移除容器", (name, pawn, layers, start) => {
  const target = boardTarget(pawn);
  const handle = start(target);
  const root = target.querySelector(`[data-map-status="${name}"]`)!;
  expect(root.getAttribute("aria-hidden")).toBe("true");
  expect(root.querySelectorAll("image")).toHaveLength(layers);
  expect(frames.flat().every((frame) => !frame.transform)).toBe(true);
  handle.stop();
  expect(target.children).toHaveLength(0);
});

test("防護罩可以脈衝，缺圖後使用 SVG 外框", () => {
  reduce = false;
  const target = boardTarget(true);
  const handle = showShield(target);
  pulseShield(handle);
  expect(frames.at(-1)?.[1]).toMatchObject({ opacity: 0.85 });
  target
    .querySelector('[data-layer="shield_bubble"] image')!
    .dispatchEvent(new Event("error"));
  expect(target.querySelector(".map-status-shield")).not.toBeNull();
  handle.stop();
  expect(target.children).toHaveLength(0);
});

function arena() {
  const stage = document.createElement("div");
  stage.className = "battle-stage";
  const target = document.createElement("div");
  stage.append(target);
  document.body.append(stage);
  return { stage, target };
}

test.each([
  ["heal", playHeal, 4],
  ["dodge", (el: HTMLElement) => playDodge(el, 1), 2],
  ["element-hit", (el: HTMLElement) => playElementHit(el, "土"), 1],
  ["special", (el: HTMLElement) => playSpecialEffect(el, el, "雷"), 1],
  ["victory", playVictory, 2],
  ["critical", playCritical, 1],
] as const)("%s 減少動態時靜態淡出並可清除", (name, start, layers) => {
  const { stage, target } = arena();
  const effect = start(target)!;
  const root = stage.querySelector(`[data-battle-effect="${name}"]`)!;
  expect(root.getAttribute("aria-hidden")).toBe("true");
  expect(root.querySelectorAll("img")).toHaveLength(layers);
  expect(
    frames.flat().every((frame) => !frame.transform && !frame.translate),
  ).toBe(true);
  effect.stop();
  expect(root.isConnected).toBe(false);
});

test("暴擊圖載入錯誤會清除特效，傳說沒有屬性圖", () => {
  const { stage, target } = arena();
  playCritical(target);
  stage.querySelector("img")!.dispatchEvent(new Event("error"));
  expect(stage.querySelector("[data-battle-effect]")).toBeNull();
  expect(battleElementArt("element_hit", "傳說")).toBeUndefined();
  expect(battleElementArt("special", "火")).toContain("/special/fire.webp");
});
