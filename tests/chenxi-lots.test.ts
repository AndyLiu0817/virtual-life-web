import { describe, expect, it } from "vitest";
import { chenxiStation } from "../src/data/chenxi-economy";
import {
  buyOutRival,
  ownedBeastLots,
  payToll,
  settleRivalToll,
  toll,
} from "../src/game/chenxi";
import {
  releaseStation,
  stationBeast,
  stationCandidates,
  stationValue,
} from "../src/game/chenxi-stations";
import { bossFixture } from "./boss-fixtures";

const station = { id: "b3", species: "mingzhu", level: 5, xp: 17 };
const reserve = { ...station, id: "b2", species: "shuoxin" };
const district = { owner: "player", level: 2, invested: 40000 } as const;
function seed(owner = "player") {
  const save = bossFixture();
  save.cash = 100000;
  save.chenxi.districts[1] = { ...district, owner };
  save.chenxi.economy.beastHouse = [reserve];
  save.chenxi.economy.lots[1] = { ...station, owner, invested: 0 };
  save.chenxi.beastSeq = 3;
  return save;
}

describe("街區駐守", () => {
  it.each([1, 5, 30])("等級 %s 加成與身價", (level) => {
    const save = seed();
    save.chenxi.economy.lots[1].level = level;
    expect(toll(save, 1)).toBe(16000 + level * chenxiStation.tollPerLevel);
    expect(stationValue({ level })).toBe(level * chenxiStation.valuePerLevel);
  });

  it("付過路費按街區計價，強制收購後影的靈獸離開", () => {
    const save = seed("shadow");
    const payment = settleRivalToll(save, 1);
    expect(payment.amount).toBe(16500);
    expect(payment.ownerIncome).toBe(payment.amount);
    expect(payment.save.cash).toBe(save.cash - payment.amount);
    expect(payment.save.chenxi.debt).toBe(0);
    expect(buyOutRival({ ...save, cash: 79999 }, 1)).toBeNull();
    expect(buyOutRival(save, 1, true)).toBeNull();
    const bought = buyOutRival(save, 1)!;
    expect(bought.price).toBe(80000);
    expect(bought.save.cash).toBe(20000);
    expect(bought.save.chenxi.economy.lots[1]).toBeUndefined();
    expect(ownedBeastLots(bought.save)).toBe(0);
    expect(ownedBeastLots(seed())).toBe(1);
  });

  it("現金不足賣街區，原駐守靈獸回家，餘額轉為負債", () => {
    const save = seed();
    save.cash = 0;
    save.chenxi.districts[4] = { ...district, owner: "shadow" };
    const paid = payToll(save, 40001);
    expect(paid.cash).toBe(0);
    expect(paid.chenxi.debt).toBe(1);
    expect(paid.chenxi.districts).toEqual({ 4: save.chenxi.districts[4] });
    expect(paid.chenxi.economy.lots).toEqual({});
    expect(paid.chenxi.economy.beastHouse).toEqual([reserve, station]);
    expect(paid.chenxi.economy.gear).toEqual(save.chenxi.economy.gear);
  });

  it("靈獸之家換位及召回都保留等級和經驗", () => {
    const save = seed();
    expect(stationCandidates(save, 1).map(({ beast }) => beast.id)).toEqual([
      "b1",
      "b2",
    ]);
    const swapped = stationBeast(save, 1, reserve.id);
    expect(swapped.cash).toBe(save.cash);
    expect(swapped.chenxi.districts[1]).toEqual(district);
    expect(swapped.chenxi.economy.beastHouse).toEqual([station]);
    expect(swapped.chenxi.economy.lots[1]).toEqual({
      ...reserve,
      owner: "player",
      invested: 0,
    });
    const recalled = releaseStation(swapped, 1);
    expect(recalled.chenxi.economy.lots).toEqual({});
    expect(recalled.chenxi.economy.beastHouse).toEqual([station, reserve]);
    expect(recalled.cash).toBe(swapped.cash);
  });
});
