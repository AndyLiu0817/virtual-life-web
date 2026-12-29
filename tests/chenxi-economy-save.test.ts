import { describe, expect, it } from "vitest";
import { maxHp } from "../src/data/battle-tuning";
import { heroMaxHp } from "../src/game/chenxi-gear";
import { enterChenxi } from "../src/game/chenxi";
import {
  economyDefaults,
  economySchema,
} from "../src/game/chenxi-economy-schema";
import {
  createSave,
  exportSave,
  importSave,
  SAVE_VERSION,
} from "../src/game/saves";

const profile = {
  name: "小晴",
  gender: "girl",
  birthday: { month: 5, day: 13 },
  bloodType: "A",
} as const;

describe("晨曦市經濟存檔", () => {
  it("進入晨曦市與舊存檔都會初始化經濟資料", () => {
    const city = enterChenxi(createSave(profile));
    expect(city.chenxi.economy).toEqual(economyDefaults());
    const legacy = JSON.parse(exportSave(city));
    delete legacy.chenxi.economy;
    delete legacy.chenxiStart.chenxi.economy;
    expect(importSave(JSON.stringify(legacy))).toEqual(city);
    expect(city.version).toBe(SAVE_VERSION);
    expect(economyDefaults().items).not.toBe(economyDefaults().items);
  });

  it("舊檔依各部位持有的最高等級補進度，售完後再讀檔仍保留", () => {
    const legacy = JSON.parse(exportSave(enterChenxi(createSave(profile))));
    legacy.chenxi.economy.gear = {
      hero: { weapon: [2, 1], armor: [3] },
      beastOwned: { "claw-3": 0, "claw-2": 1, "plate-1": 2, "bell-3": 1 },
    };
    const save = importSave(JSON.stringify(legacy))!;
    const gear = save.chenxi.economy.gear;
    expect(gear.highestPurchased).toEqual({
      weapon: 2,
      armor: 3,
      claw: 2,
      plate: 1,
      bell: 3,
    });
    gear.hero.weapon = [];
    gear.beastOwned = {};
    expect(importSave(exportSave(save))).toEqual(save);
  });

  it("防具提高的 HP 上限在本體與階段快照中都能往返", () => {
    const city = enterChenxi(createSave(profile));
    const economy = economySchema.parse({
      gear: { hero: { armor: [3] }, equipped: { armor: 3 } },
    });
    const equipped = { ...city, chenxi: { ...city.chenxi, economy } };
    const hp = heroMaxHp(equipped) - 1;
    expect(hp).toBeGreaterThan(maxHp(city.stats.fitness));
    const chenxi = { ...equipped.chenxi, hp };
    const save = {
      ...equipped,
      chenxi,
      chenxiStart: { ...city.chenxiStart!, chenxi },
    };
    expect(importSave(exportSave(save))).toEqual(save);
  });

  it("完整匯出及還原道具、裝備、回合與保有經驗的靈獸", () => {
    const city = enterChenxi(createSave(profile));
    const economy = economySchema.parse({
      items: { lunchbox: 99_999, energyDrink: 2 },
      gear: {
        hero: { weapon: [1, 3] },
        equipped: { weapon: 3 },
        beastOwned: { "claw-2": 1 },
        beastEquipped: { b1: "claw-2" },
      },
      lastDrinkTurn: 2,
      beastHouse: [{ id: "b1", species: "nixin", level: 1, xp: 9 }],
      lots: {
        1: {
          id: "b22",
          owner: "player",
          species: "qinglv",
          level: 5,
          invested: 0,
          xp: 19,
        },
      },
    });
    const save = {
      ...city,
      chenxi: {
        ...city.chenxi,
        economy,
        beastSeq: 22,
        districts: {
          1: { owner: "player", level: 1 as const, invested: 20000 },
        },
      },
    };
    expect(importSave(exportSave(save))).toEqual(save);
    expect(economySchema.safeParse({ items: { lunchbox: -1 } }).success).toBe(
      false,
    );
    expect(economySchema.safeParse({ items: { lunchbox: 1.5 } }).success).toBe(
      false,
    );
    expect(
      economySchema.safeParse({ gear: { equipped: { armor: 4 } } }).success,
    ).toBe(false);
  });
});
