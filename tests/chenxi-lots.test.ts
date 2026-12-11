import { describe, expect, it } from "vitest";
import { starters } from "../src/data/beasts";
import { chenxiLot } from "../src/data/chenxi-economy";
import { enterChenxi, ownedBeastLots, rivalOwner } from "../src/game/chenxi";
import {
  buyOutLot,
  grantDebugBeasts,
  investInLot,
  lotBuyoutPrice,
  lotToll,
  lotValue,
  payLotToll,
  placeableBeasts,
  placeBeast,
  recallBeast,
} from "../src/game/chenxi-lots";
import { createSave } from "../src/game/saves";

const city = enterChenxi(
  createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
);
city.chenxi.beastSeq = 1;
city.chenxi.beast = { id: "b1", species: starters[0], level: 1, xp: 0 };
city.chenxi.party = [city.chenxi.beast];
const duplicate = { ...city.chenxi.beast, id: "b2" };
const [tile] = chenxiLot.tiles;
const reserve = { id: "b3", species: starters[1], level: 5, xp: 17 };
const lot = { ...reserve, owner: rivalOwner, invested: 6003 };
const seed = (cash: number, owner = rivalOwner, level = reserve.level) => ({
  ...city,
  cash,
  chenxi: {
    ...city.chenxi,
    economy: {
      ...city.chenxi.economy,
      lots: { [tile]: { ...lot, owner, level } },
    },
  },
});

describe("靈獸格", () => {
  it.each([1, 5, chenxiLot.levelCap])("等級 %s 的身價", (level) => {
    for (const invested of [0, 6000])
      expect(lotValue({ level, invested })).toBe(
        level * chenxiLot.baseValue + invested,
      );
  });

  it("過路費、收購與原主人的款項", () => {
    const toll = Math.round(lotValue(lot) * chenxiLot.tollRate);
    const buyout = lotValue(lot) * chenxiLot.buyoutMultiplier;
    expect(lotToll(lot)).toBe(toll);
    expect(lotBuyoutPrice(lot)).toBe(buyout);
    const payment = payLotToll(seed(toll), tile)!;
    expect(payment).toMatchObject({
      owner: rivalOwner,
      price: toll,
      debtAdded: 0,
      save: { cash: 0 },
    });
    expect(buyOutLot(seed(buyout - 1), tile)).toBeNull();
    const blocked = seed(buyout);
    expect(buyOutLot(blocked, tile, true)).toBeNull();
    expect(blocked.cash).toBe(buyout);
    const result = buyOutLot(seed(buyout), tile)!;
    expect(result).toMatchObject({
      price: buyout,
      owner: rivalOwner,
      save: { cash: 0 },
    });
    expect(result.save.chenxi.economy.lots[tile]).toEqual({
      ...lot,
      owner: "player",
    });
    expect(ownedBeastLots(result.save)).toBe(1);
    expect(ownedBeastLots(seed(buyout))).toBe(0);
  });

  it("現金不足依序賣街區，餘額轉為負債", () => {
    const save = seed(0);
    const toll = lotToll(lot);
    save.chenxi.districts = {
      1: { owner: "player", invested: toll - 1, level: 1 },
      4: { owner: rivalOwner, invested: toll * 2, level: 1 },
    };
    const result = payLotToll(save, tile)!;
    expect(result).toMatchObject({ debtAdded: 1, sold: 1, save: { cash: 0 } });
    expect(result.save.chenxi.districts[4]).toEqual(save.chenxi.districts[4]);
    expect(result.save.chenxi.economy).toEqual(save.chenxi.economy);
  });

  it("放置排除主力，投資和收回保留等級與經驗", () => {
    const economy = {
      ...city.chenxi.economy,
      beastHouse: [duplicate, reserve],
    };
    const save = {
      ...city,
      cash: chenxiLot.investCost,
      chenxi: { ...city.chenxi, beastSeq: 3, economy },
    };
    expect(placeableBeasts(save).map(({ species }) => species)).toEqual([
      duplicate.species,
      reserve.species,
    ]);
    expect(placeBeast(save, tile, city.chenxi.beast!.id)).toBe(save);
    const placed = placeBeast(save, tile, reserve.id);
    expect(placed.cash).toBe(save.cash - chenxiLot.placeCost);
    expect(placed.chenxi.economy.beastHouse).toEqual([duplicate]);
    expect(placed.chenxi.economy.lots[tile]).toEqual({
      ...reserve,
      owner: "player",
      invested: 0,
    });
    expect(placeBeast(placed, tile, city.chenxi.beast!.id)).toBe(placed);
    const poor = { ...placed, cash: chenxiLot.investCost - 1 };
    expect(investInLot(poor, tile)).toBe(poor);
    const max = seed(chenxiLot.investCost, "player", chenxiLot.levelCap);
    expect(investInLot(max, tile)).toBe(max);
    const nearMax = seed(
      chenxiLot.investCost,
      "player",
      chenxiLot.levelCap - 1,
    );
    expect(investInLot(nearMax, tile).chenxi.economy.lots[tile].level).toBe(
      chenxiLot.levelCap,
    );
    const invested = investInLot(placed, tile);
    expect(invested.cash).toBe(0);
    expect(invested.chenxi.economy.lots[tile]).toMatchObject({
      level: reserve.level + chenxiLot.investLevels,
      invested: chenxiLot.investCost,
    });
    const recalled = recallBeast(invested, tile);
    expect(recalled.chenxi.economy.lots[tile]).toBeUndefined();
    expect(recalled.chenxi.economy.beastHouse.at(-1)).toEqual({
      ...reserve,
      level: reserve.level + chenxiLot.investLevels,
    });
    expect(recalled.cash).toBe(invested.cash);
  });

  it("除錯只補齊兩隻非主力的起始靈獸", () => {
    const debug = grantDebugBeasts(city);
    expect(debug.chenxi.economy.beastHouse).toEqual(
      starters.slice(1).map((species, index) => ({
        id: `b${index + 2}`,
        species,
        level: chenxiLot.debugLevel,
        xp: chenxiLot.debugXp,
      })),
    );
    expect(grantDebugBeasts(debug)).toEqual(debug);
  });
});
