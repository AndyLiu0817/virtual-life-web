// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createMapStatusFx } from "../src/chenxi-tiles/map-status";
import { mapCardTuning } from "../src/data/map-card-tuning";
import * as art from "../src/map-card-art";
import { frozenFlakes, showFrozen, playBeastAway } from "../src/map-card-fx";
import { bossFixture } from "./boss-fixtures";

let reduced = true;
const animate = vi.fn(() => ({
  finished: new Promise(() => {}),
  cancel: vi.fn(),
}));
beforeEach(() => {
  reduced = true;
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({
    matches: reduced,
    addEventListener() {},
    removeEventListener() {},
  }));
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value: animate,
  });
});
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  animate.mockClear();
  Reflect.deleteProperty(Element.prototype, "animate");
});

function board() {
  document.body.innerHTML = `<svg>
    <g class="board-pawn"><g class="pawn-art"></g></g>
    <g class="board-rival"><g class="pawn-art"></g></g>
    <g class="board-tile" data-kind="district" data-tile="1"></g>
    <g class="board-tile" data-kind="district" data-tile="4"></g>
    <g class="board-tile" data-kind="district" data-tile="7"></g>
    <g class="board-tile" data-kind="lot" data-tile="20"></g>
    </svg>`;
  const svg = document.querySelector("svg")!;
  for (const g of svg.querySelectorAll("g"))
    g.getBBox = () => ({ width: 90 }) as DOMRect;
  return svg;
}

test("凍結靜態圖層、錨點、霜色與雪花可完全移除", () => {
  const svg = board();
  const pawn = svg.querySelector<SVGGElement>(".board-pawn")!;
  const handle = showFrozen(pawn);
  const children = [...pawn.children];
  expect(children.map((node) => node.getAttribute("data-part"))).toEqual([
    "back",
    null,
    "front",
  ]);
  const [back, , front] = children;
  expect(back.getAttribute("aria-hidden")).toBe("true");
  expect(front.getAttribute("aria-hidden")).toBe("true");
  expect(back.querySelectorAll('[data-layer="frost_mist"]')).toHaveLength(1);
  expect(front.querySelectorAll('[data-layer="snowflake"]')).toHaveLength(
    mapCardTuning.frozenFlakes,
  );
  expect(front.textContent).toContain("凍結中");
  expect(animate).not.toHaveBeenCalled();
  for (const layer of ["back", "front"]) {
    const image = pawn.querySelector(`[data-layer="frozen_${layer}"] image`)!;
    const height = Number(image.getAttribute("height"));
    const center = Number(
      image
        .parentElement!.parentElement!.getAttribute("transform")!
        .split(" ")[1]
        .slice(0, -1),
    );
    expect(center + height * (398 / 512 - 0.5)).toBeCloseTo(0);
  }
  expect(pawn.classList.contains("map-status-frozen-pawn")).toBe(true);
  expect(frozenFlakes(90)).toEqual(frozenFlakes(90));
  expect(frozenFlakes(90)).toHaveLength(8);
  handle.stop();
  expect(pawn.children).toHaveLength(1);
  expect(pawn.classList.contains("map-status-frozen-pawn")).toBe(false);
});

test.each(["missing", "error"])("凍結任一圖層 %s 時成對退回", (failure) => {
  const pawn = board().querySelector<SVGGElement>(".board-pawn")!;
  if (failure === "missing") {
    const original = art.mapCardFxArt;
    vi.spyOn(art, "mapCardFxArt").mockImplementation((name) =>
      name === "frozen_front" ? "" : original(name),
    );
  }
  const handle = showFrozen(pawn);
  if (failure === "error")
    pawn
      .querySelector('[data-layer="frozen_back"] image')!
      .dispatchEvent(new Event("error"));
  expect(pawn.querySelector(".map-status-frozen-outline")).not.toBeNull();
  expect(pawn.querySelector("[data-layer='frozen_front'] image")).toBeNull();
  expect(pawn.textContent).toContain("凍結中");
  handle.stop();
  expect(pawn.querySelector(".map-status-frozen-outline")).toBeNull();
});

test("同步器依存檔重建，重複更新不疊加，旗標清除時把持續特效移除", () => {
  const svg = board();
  const view = createMapStatusFx();
  const save = bossFixture();
  save.chenxi.mapHand = ["shield"];
  save.chenxi.shadow.active = true;
  save.chenxi.shadow.mapHand = ["shield"];
  view.sync(save, svg);
  expect(svg.querySelectorAll('[data-map-status="shield"]')).toHaveLength(0);
  save.chenxi.mapCards.shielded = save.chenxi.shadow.shielded = true;
  save.chenxi.shadow.frozen = true;
  save.chenxi.mapCards.frozen = save.chenxi.mapCards.lost = true;
  save.chenxi.districts = {
    1: { owner: "player", level: 1, invested: 20000 },
    4: { owner: "shadow", level: 1, invested: 20000 },
    7: { owner: "player", level: 1, invested: 20000 },
  };
  save.chenxi.mapCards.closed = { 1: save.turn, 4: save.turn - 1 };
  save.chenxi.mapCards.rentUp = { player: true, shadow: true };
  for (let i = 0; i < 3; i++) view.sync(save, svg);
  for (const [name, count] of [
    ["shield", 2],
    ["frozen", 4],
    ["lost", 1],
    ["closure", 1],
    ["rentup", 3],
  ] as const)
    expect(svg.querySelectorAll(`[data-map-status="${name}"]`)).toHaveLength(
      count,
    );
  save.turn++;
  save.chenxi.mapCards.shielded = save.chenxi.shadow.shielded = false;
  save.chenxi.mapCards.lost =
    save.chenxi.mapCards.frozen =
    save.chenxi.shadow.frozen =
      false;
  save.chenxi.mapCards.rentUp = { player: false, shadow: false };
  view.sync(save, svg);
  expect(svg.querySelectorAll("[data-map-status]")).toHaveLength(0);
});

test("靈獸出走動畫在到期或提前清除後完成", async () => {
  const tile = board().querySelector<SVGGElement>('[data-kind="lot"]')!;
  const first = playBeastAway(tile);
  await vi.runAllTimersAsync();
  await first.done;
  expect(tile.children.length).toBe(0);
  const second = playBeastAway(tile);
  second.stop();
  await second.done;
  expect(tile.children.length).toBe(0);
});
