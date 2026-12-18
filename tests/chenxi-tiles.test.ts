import { existsSync, readdirSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { tileArtName } from "../src/board-tile-art";
import { bindChenxiTurns } from "../src/chenxi-view";
import { chenxiBoard } from "../src/data/chenxi-board";
import { tileLabels } from "../src/data/junior";
import {
  buyOutRival,
  districtOwnerName,
  enterChenxi,
  rivalOwner,
  settleRivalToll,
} from "../src/game/chenxi";
import { createSave, type Save } from "../src/game/saves";

vi.mock("../src/audio", () => ({
  openAudioDialog: vi.fn(),
  playEffect: vi.fn(),
}));

const city = enterChenxi(
  createSave({
    name: "晨曦旅人",
    gender: "girl",
    birthday: { month: 3, day: 21 },
    bloodType: "A",
  }),
);
const levels = [1, 2, 3] as const;
const property = (owner: string, level: 1 | 2 | 3, invested = 10000) => ({
  owner,
  level,
  invested,
});
function withDistricts(
  districts: Save["chenxi"]["districts"],
  cash = 70000,
): Save {
  return { ...city, cash, chenxi: { ...city.chenxi, districts } };
}

it("resolves all eighteen Chenxi textures and preserves the school names", () => {
  const kinds = [
    ...new Set(chenxiBoard.tiles.map(({ kind }) => kind)),
    "fork",
  ] as const;
  const art = new URL("../src/board-art/", import.meta.url);
  const names = kinds.map((kind) => tileArtName("chenxi", kind));
  for (const [owner, variant] of [
    ["player", "mine"],
    ["shadow", "rival"],
  ] as const) {
    for (const level of levels) {
      const name = tileArtName("chenxi", "district", property(owner, level));
      expect(name).toBe(`chenxi/chenxi-district-${variant}-lv${level}-clay`);
      names.push(name);
    }
  }
  expect(kinds).toHaveLength(12);
  for (const kind of kinds)
    expect(tileArtName("chenxi", kind)).toBe(`chenxi/chenxi-${kind}-clay`);
  expect(names.map((name) => `${name}.webp`).sort()).toEqual(
    readdirSync(new URL("chenxi/", art))
      .filter(
        (name) =>
          name.endsWith("-clay.webp") && name !== "chenxi-lot-clay.webp",
      )
      .map((name) => `chenxi/${name}`)
      .sort(),
  );
  for (const name of names)
    expect(existsSync(new URL(`${name}.webp`, art))).toBe(true);
  for (const stage of ["junior", "high", "university"] as const) {
    for (const kind of Object.keys(tileLabels) as (keyof typeof tileLabels)[])
      expect(tileArtName(stage, kind, property("shadow", 3))).toBe(
        `${kind}-clay`,
      );
  }
  expect(districtOwnerName("player")).toBe("你");
  expect(districtOwnerName(rivalOwner)).toBe("影");
  expect(districtOwnerName("其他持有人")).toBe("其他持有人");
});

it.each([
  [1, 2000],
  [2, 4000],
  [3, 8000],
] as const)("charges rival toll for level %s", (level, amount) => {
  const district = property(rivalOwner, level);
  const save = withDistricts({ 1: district });
  expect(settleRivalToll(save, 1)).toEqual({
    amount,
    dividend: 0,
    ownerIncome: amount,
    stockSales: [],
    save: { ...save, cash: save.cash - amount },
    soldTiles: [],
    debtAdded: 0,
  });
  expect(
    settleRivalToll(withDistricts({ 1: district, 4: district, 7: district }), 1)
      .amount,
  ).toBe(amount * 2);
  expect(
    settleRivalToll(
      { ...save, chenxi: { ...save.chenxi, job: "房仲" } },
      1,
      "律師",
    ).amount,
  ).toBe(amount * 0.75);
});

it("liquidates the cheapest districts first and records outstanding toll", () => {
  const rival = property("a future rival", 3);
  const districts = {
    1: property("player", 2, 3000),
    4: property("player", 1, 2000),
    7: rival,
  };
  const partlyCovered = settleRivalToll(withDistricts(districts, 6000), 7);
  expect(partlyCovered.soldTiles).toEqual([4]);
  expect(partlyCovered.debtAdded).toBe(0);
  expect(partlyCovered.save.chenxi.districts).toEqual({
    1: districts[1],
    7: rival,
  });
  const uncovered = settleRivalToll(withDistricts(districts, 1000), 7);
  expect(uncovered.soldTiles).toEqual([4, 1]);
  expect(uncovered.debtAdded).toBe(2000);
  expect(uncovered.save.cash).toBe(0);
  expect(uncovered.save.chenxi).toMatchObject({
    districts: { 7: rival },
    debt: 2000,
  });
});

it("buys out a rival at twice the investment and preserves the level", () => {
  const district = property("a future rival", 3);
  const save = withDistricts({ 1: district, 4: property("player", 2) });
  expect(buyOutRival(save, 1)).toMatchObject({
    price: 20000,
    save: {
      cash: 50000,
      chenxi: { districts: { 1: property("player", 3, 20000) } },
    },
  });
  expect(buyOutRival({ ...save, cash: 19999 }, 1)).toBeNull();
  expect(buyOutRival(save, 1, true)).toBeNull();
  expect(buyOutRival(save, 4)).toBeNull();
  expect(buyOutRival(save, 7)).toBeNull();
  expect(
    buyOutRival(withDistricts({ 1: property("shadow", 1, 0) }, 0), 1),
  ).toMatchObject({
    price: 0,
    save: { chenxi: { districts: { 1: property("player", 1, 0) } } },
  });
});

it.each([0, 1])(
  "notifies the original owner after committed payments (buyout choice %s)",
  async (choice) => {
    const debug = { dataset: { chenxiDebug: "rival" }, onclick: () => {} };
    const fakeElement = { append() {}, setAttribute() {} };
    const app = {
      querySelector: () => fakeElement,
      querySelectorAll: () => [debug],
    } as unknown as HTMLElement;
    vi.stubGlobal("document", { createElement: () => ({ ...fakeElement }) });
    try {
      let save = withDistricts({ 1: property(rivalOwner, 2) });
      save = {
        ...save,
        tutorial: { ...save.tutorial, cityDistrict: true },
        chenxi: {
          ...save.chenxi,
          introSeen: true,
          beast: { id: "b1", species: "shuoxin", level: 1, xp: 0 },
        },
      };
      const notified = vi.fn((_owner: string, _amount: number) => save.cash);
      const prompt = vi
        .fn()
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(choice);
      let finish!: () => void;
      const done = new Promise<void>((resolve) => {
        finish = resolve;
      });
      bindChenxiTurns(
        {
          app,
          prompt,
          debug: true,
          home() {},
          roll: { focus() {} } as HTMLButtonElement,
          getSave: () => save,
          update: (next) => {
            save = next;
          },
          persist() {},
          place() {},
          follow() {},
          lock: (active) => {
            if (!active) finish();
          },
          animateStep: async () => {},
          chooseRoute: async () => {},
          dice: async () => {},
        },
        notified,
      );
      debug.onclick();
      await done;
      expect(notified.mock.calls).toEqual(
        choice === 0
          ? [
              [rivalOwner, 4000],
              [rivalOwner, 20000],
            ]
          : [[rivalOwner, 4000]],
      );
      expect(notified.mock.results.map(({ value }) => value)).toEqual(
        choice === 0 ? [66000, 46000] : [66000],
      );
    } finally {
      vi.unstubAllGlobals();
    }
  },
);
