import { beastSkillEffects } from "../src/data/beast-skill-effects";
import reviewedSkillEffects from "./fixtures/beast-skill-effects.json";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import fx from "../art/fx/evolution/evo_fx_manifest.json";
import { beastStats, beasts, type BeastId } from "../src/data/beasts";
import { beastGrowth, beastStatKeys } from "../src/data/beast-growth";
import {
  applyBeastXp,
  levelUpBeast,
  levelUpCarriedBeasts,
  type ActiveBeast,
} from "../src/game/beast-growth";
import { chenxiStep, enterChenxi } from "../src/game/chenxi";
import { applyLifeEvent } from "../src/game/chenxi-life-events";
import { chenxiLifeEvents } from "../src/data/chenxi-life-events";
import {
  createSave,
  exportSave,
  importSave,
  SAVE_VERSION,
} from "../src/game/saves";

const beast: ActiveBeast = { id: "b1", species: "shuoxin", level: 9, xp: 17 };
const reserve = { id: "b2", species: "mingzhu", level: 9, xp: 3 };
const tile = 20;
const lot = { ...reserve, id: "b3", owner: "player", invested: 0 };
const base = enterChenxi(
  createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
);
const city = {
  ...base,
  boardTile: 47,
  cash: 10000,
  chenxi: {
    ...base.chenxi,
    beast,
    economy: {
      ...base.chenxi.economy,
      beastHouse: [reserve],
      lots: { [tile]: lot },
    },
  },
};

test("經驗邊界、溢出連升與滿級歸零", () => {
  expect(applyBeastXp(beast, 162)).toMatchObject({
    toLevel: 9,
    beast: { xp: 179 },
  });
  expect(applyBeastXp(beast, 163)).toMatchObject({
    toLevel: 10,
    beast: { xp: 0 },
  });
  expect(applyBeastXp(beast, 370)).toMatchObject({
    toLevel: 11,
    beast: { xp: 7 },
  });
  expect(applyBeastXp(beast, 20000)).toMatchObject({
    toLevel: 30,
    beast: { xp: 0 },
  });
  expect(applyBeastXp({ ...beast, level: 30 }, 12)).toMatchObject({
    fromLevel: 30,
    toLevel: 30,
    beast: { xp: 0 },
  });
});

test("跨兩段時依次回傳進化，普通升級保留經驗", () => {
  const first = { from: "爍芯", to: "炎弧", rank: 1, level: 10 };
  const second = { from: "炎弧", to: "赫輪", rank: 2, level: 20 };
  expect(levelUpBeast(beast, 1)).toMatchObject({
    fromLevel: 9,
    toLevel: 10,
    evolutions: [first],
    beast: { xp: 17 },
  });
  expect(levelUpBeast(beast, 11).evolutions).toEqual([first, second]);
  expect(levelUpBeast({ ...beast, level: 19 }, 1).evolutions).toEqual([second]);
  expect(levelUpBeast({ ...beast, level: 10 }, 1).evolutions).toEqual([]);
  expect(levelUpBeast({ ...beast, level: 29 }, 1)).toMatchObject({
    toLevel: 30,
    evolutions: [],
    beast: { xp: 0 },
  });
});

test.each([1, 2])("剩 %s 步抵達起點會升隊伍與駐守靈獸", (steps) => {
  const result = chenxiStep(city, steps);
  expect(result.save.boardTile).toBe(0);
  expect(result.beastLevelUps).toMatchObject([{ fromLevel: 9, toLevel: 10 }]);
  expect(result.save.chenxi.beast).toEqual({ ...beast, level: 10 });
  expect(result.save.chenxi.economy.lots[tile]).toEqual({
    ...lot,
    level: 10,
  });
  expect(result.save.chenxi.economy.beastHouse).toEqual([reserve]);
  expect(result.stationLevelUps).toMatchObject([{ fromLevel: 9, toLevel: 10 }]);
  expect(chenxiStep(result.save, 2).beastLevelUps).toEqual([]);
  expect(
    chenxiStep({ ...city, chenxi: { ...city.chenxi, beast: null } }, steps)
      .beastLevelUps,
  ).toEqual([]);
  expect(
    chenxiStep(
      {
        ...city,
        chenxi: { ...city.chenxi, beast: { ...beast, level: 30, xp: 0 } },
      },
      steps,
    ).beastLevelUps,
  ).toMatchObject([{ fromLevel: 30, toLevel: 30 }]);
  expect(
    levelUpCarriedBeasts([beast, reserve], 2).map(({ beast }) => beast),
  ).toEqual([
    { ...beast, level: 11 },
    { ...reserve, level: 11 },
  ]);
});

test("人生無常的等級獎勵回傳進化，滿級後保持原級", () => {
  const event = chenxiLifeEvents.find(({ no }) => no === 10)!;
  const result = applyLifeEvent(city, event, "player", () => 0)!;
  expect(result.growth[0].evolutions).toEqual([
    { from: "爍芯", to: "炎弧", rank: 1, level: 10 },
  ]);
  expect(result.save.chenxi.beast).toEqual({ ...beast, level: 10 });
  expect(result.save.chenxi.economy.lots[tile]).toEqual(lot);
  expect(result.save.cash).toBe(city.cash);
  const max = {
    ...city,
    chenxi: { ...city.chenxi, beast: { ...beast, level: 30 } },
  };
  const capped = applyLifeEvent(max, event, "player", () => 0)!;
  expect(capped.growth).toEqual([]);
  expect(capped.save.chenxi.beast).toEqual(max.chenxi.beast);
  expect(capped.save.cash).toBe(max.cash);
});

test("每段進化只對指定強項加一次 Lv1 數值的 15%", () => {
  for (const species of Object.keys(beasts) as BeastId[]) {
    if (beasts[species].names.length === 1) continue;
    const base = beasts[species];
    for (const [level, rank] of [
      [1, 0],
      [9, 0],
      [10, 1],
      [19, 1],
      [20, 2],
      [30, 2],
    ]) {
      const stats = beastStats(species, level);
      for (const key of beastStatKeys) {
        const jump = beastGrowth.strong[species].includes(key)
          ? rank * Math.round(base[key] * beastGrowth.evolutionBoost)
          : 0;
        expect(stats[key], `${species} Lv${level} ${key}`).toBe(
          Math.round(base[key] * (1 + 0.1 * (level - 1))) + jump,
        );
      }
    }
  }
  expect(beastStats("shuoxin", 9)).toMatchObject({
    hp: 50,
    attack: 25,
    defense: 13,
    speed: 22,
  });
  expect(beastStats("shuoxin", 10)).toMatchObject({
    hp: 53,
    attack: 29,
    defense: 13,
    speed: 25,
  });
});

test("舊存檔的靈獸欄位與驗證保持相容", () => {
  const { version, chenxi } = importSave(exportSave(city));
  expect(version).toBe(SAVE_VERSION);
  expect(chenxi.beast).toEqual(beast);
  expect(chenxi.economy.beastHouse).toEqual([
    reserve,
    { ...reserve, id: lot.id },
  ]);
  expect(chenxi.economy.lots[tile]).toBeUndefined();
  const invalid = (species: string, level: number) =>
    JSON.stringify({
      ...city,
      chenxi: { ...city.chenxi, beast: { id: "b1", species, level, xp: 0 } },
    });
  expect(importSave(invalid("未知", 10)).chenxi.beast).toBeNull();
  expect(() => importSave(invalid(beast.species, 31))).toThrow(
    "存檔內容不完整或格式不正確",
  );
});

test("核准素材的 45 個 MD5 相符，所有 PNG 均為 RGBA", () => {
  expect(Object.keys(fx.md5)).toHaveLength(45);
  for (const [file, md5] of Object.entries(fx.md5)) {
    const data = readFileSync(new URL(`../${file}`, import.meta.url));
    expect(createHash("md5").update(data).digest("hex"), file).toBe(md5);
    if (file.endsWith(".png")) {
      expect(data.toString("ascii", 12, 16), file).toBe("IHDR");
      expect(data[25], file).toBe(6);
    }
  }
});

test("十隻靈獸的兩階屬性技說明符合定稿原文", () => {
  expect(beastSkillEffects).toStrictEqual(reviewedSkillEffects);
});
