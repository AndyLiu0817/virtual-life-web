// @vitest-environment happy-dom
import { boardCamera } from "../src/board-camera";
import { orbitFrames } from "../src/effect-motion";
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
const timings: (number | KeyframeAnimationOptions)[] = [];
let reduce = true;

beforeEach(() => {
  reduce = true;
  frames.length = 0;
  timings.length = 0;
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduced-motion") && reduce,
    addEventListener() {},
    removeEventListener() {},
  }));
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value: (
      keyframes: Keyframe[],
      options: number | KeyframeAnimationOptions,
    ) => {
      frames.push(keyframes);
      timings.push(options);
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

test("防護罩使用正圓圖像及彈出動畫，命中閃亮後淡出", () => {
  reduce = false;
  const target = boardTarget(true);
  const handle = showShield(target);
  const bubble = target.querySelector('[data-layer="shield_bubble"] image')!;
  expect(Number(bubble.getAttribute("width"))).toBeCloseTo(121.5);
  expect(Number(bubble.getAttribute("height"))).toBeCloseTo(121.5);
  expect(target.querySelector("ellipse")).toBeNull();
  expect(frames).toContainEqual([
    { opacity: 0.92 },
    { opacity: 1 },
    { opacity: 0.92 },
  ]);
  expect(frames).toContainEqual([
    { transform: "scale(0.6)" },
    { transform: "scale(1.05)", offset: 0.7 },
    { transform: "scale(1)" },
  ]);
  const stars = target.querySelectorAll('[data-layer="sparkle_white"] image');
  expect(stars).toHaveLength(6);
  expect([...stars].map((star) => star.getAttribute("width"))).toEqual(
    Array(6).fill("18"),
  );
  expect(timings).toEqual(
    expect.arrayContaining(
      Array.from({ length: 6 }, (_, i) =>
        expect.objectContaining({ duration: 1200, delay: -i * 190 }),
      ),
    ),
  );
  expect(
    timings.filter(
      (timing) => typeof timing === "object" && timing.duration === 5000,
    ),
  ).toHaveLength(6);
  expect(frames).toContainEqual(
    orbitFrames(90 * 1.35 * 0.46, 90 * 1.35 * 0.2, 0),
  );
  expect(frames.filter((keys) => keys[0].opacity === 0.65)).toEqual(
    Array.from({ length: 6 }, () => [
      { opacity: 0.65 },
      { opacity: 1 },
      { opacity: 0.65 },
    ]),
  );
  pulseShield(handle);
  expect(frames.at(-1)?.[1]).toMatchObject({ filter: "brightness(1.7)" });
  expect(frames.at(-1)?.at(-1)).toMatchObject({ opacity: 0 });
  handle.stop();
  expect(target.children).toHaveLength(0);
});

test("減少動態時兩顆防護罩各有獨立的玻璃漸層和六顆靜態星星", () => {
  const player = boardTarget(true);
  const rival = boardTarget(true);
  showShield(player);
  showShield(rival);
  const gradientIds = [player, rival].map((target) => {
    const glass = target.querySelector('circle[data-layer="shield_glass"]');
    const gradient = target.querySelector("radialGradient")!;
    expect(glass?.getAttribute("fill")).toBe(`url(#${gradient.id})`);
    expect(target.querySelector("ellipse")).toBeNull();
    expect(
      target.querySelectorAll('[data-layer="sparkle_white"] image'),
    ).toHaveLength(6);
    expect(target.querySelectorAll("image")).toHaveLength(7);
    expect(
      target.querySelector<SVGGElement>(".map-status-shield-sphere")?.style
        .opacity,
    ).toBe("0.96");
    return gradient.id;
  });
  expect(new Set(gradientIds).size).toBe(2);
  expect(frames).toHaveLength(0);
});

test("迷路的星星保留原本的反向軌道與閃爍", () => {
  reduce = false;
  showLost(boardTarget(true));
  expect(frames).toContainEqual(orbitFrames(90 * 0.55, 90 * 0.22, 0, true));
  expect(frames).toContainEqual([
    { opacity: 0.45 },
    { opacity: 1 },
    { opacity: 0.45 },
  ]);
});

test("鏡頭暫時跟拍影，時間到回到玩家，看全圖時維持原位", () => {
  const viewport = document.createElement("div");
  const world = document.createElement("div");
  viewport.append(world);
  document.body.append(viewport);
  Object.defineProperties(viewport, {
    clientWidth: { value: 200 },
    clientHeight: { value: 300 },
  });
  Object.defineProperties(world, {
    offsetWidth: { value: 200 },
    offsetHeight: { value: 300 },
  });
  const camera = boardCamera(world, true);
  const rival = { x: 0.8, y: 0.8 };
  camera.follow({ x: 0.3, y: 0.3 });
  const playerView = world.style.transform;
  camera.peek(rival, 1200);
  const rivalView = world.style.transform;
  expect(rivalView).not.toBe(playerView);
  camera.follow({ x: 0.4, y: 0.4 });
  vi.advanceTimersByTime(1199);
  expect(world.style.transform).toBe(rivalView);
  vi.advanceTimersByTime(1);
  expect(world.style.transform).not.toBe(rivalView);
  expect(world.style.transform).not.toBe(playerView);
  camera.setOverview(true);
  camera.peek(rival, 1200);
  expect(world.style.transform).toBe("translate(0%, 0%) scale(1)");
  vi.advanceTimersByTime(1200);
  expect(world.style.transform).toBe("translate(0%, 0%) scale(1)");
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
