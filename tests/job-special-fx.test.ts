// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { jobCombat } from "../src/data/specials";
import { accents, jobSpecialFx } from "../src/data/job-special-fx";
import { playCenterSpecial } from "../src/battle-fx";

test("每個職業都有獨立圖騰、配色及三階招式變化", () => {
  const jobs = Object.keys(jobCombat);
  expect(Object.keys(jobSpecialFx).sort()).toEqual(jobs.sort());
  const all = Object.values(jobSpecialFx);
  for (const values of [
    all.map((a) => a.id),
    all.map((a) => a.body),
    all.map((a) => a.tone + a.light),
  ]) {
    expect(new Set(values).size).toBe(jobs.length);
  }
  for (const job of jobs) {
    const { moves } = jobSpecialFx[job];
    expect(new Set(moves).size, job).toBe(3);
    expect(
      new Set(jobCombat[job].specials.map((move) => move.name)).size,
      job,
    ).toBe(3);
    for (const accent of moves) expect(accents[accent]).toBeDefined();
  }
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test.each([
  ["社會新鮮人", 1, "fist", "拚命三郎", "dash"],
  ["打工族", 1, "punch-clock", "拚命三郎", "bolt"],
  ["廚師", 2, "wok", "旋風快刀", "blade"],
  ["保全", 3, "riot-shield", "絕對守衛", "crown"],
  ["靈尊", 3, "genesis", "至高靈尊・創世", "star"],
] as const)(
  "%s 第 %i 階切入、命中與清除",
  async (job, tier, id, name, accent) => {
    const arena = document.createElement("div");
    const cancel = vi.fn();
    Object.assign(arena, { animate: () => ({ cancel }) });
    const special = jobCombat[job].specials[tier - 1];
    const speed = tier as 1 | 2 | 3;
    const impact = playCenterSpecial(
      arena,
      { save: { chenxi: { job }, gender: "girl" }, special },
      speed,
      new AbortController().signal,
    );
    const layer = arena.querySelector<HTMLElement>(".battle-center-special")!;
    expect(layer.dataset).toMatchObject({ job, crest: id, tier: String(tier) });
    expect(layer.querySelector("strong")?.textContent).toBe("必殺・" + name);
    expect(layer.querySelector("small")?.textContent).toBe(special.description);
    expect(layer.querySelector("svg")?.dataset.accent).toBe(accent);
    expect(layer.querySelector(".special-crest path")?.getAttribute("d")).toBe(
      jobSpecialFx[job].body,
    );
    await vi.advanceTimersByTimeAsync(Math.ceil(1000 / speed));
    await impact;
    expect(arena.childElementCount).toBe(1);
    await vi.advanceTimersByTimeAsync(200 / speed);
    expect(arena.childElementCount).toBe(0);
    expect(cancel).toHaveBeenCalledOnce();
  },
);
