import { expect, it } from "vitest";
import { partyTuning } from "../src/data/beast-party";
import { encounter, wildPool } from "../src/game/battle";
import {
  captureRate,
  isWildCapturable,
  rollCapture,
} from "../src/game/beast-capture";
import { enterChenxi } from "../src/game/chenxi";
import { createSave } from "../src/game/saves";
import { beastProfile, testBeast, withLead, withParty } from "./beast-fixtures";

const city = () => withLead(enterChenxi(createSave(beastProfile)), testBeast());

it.each([
  ["社會新鮮人", 0.3],
  ["研究員", 0.4],
  ["馭獸師", 0.3],
] as const)("%s 的收服機率為 %s，判定採嚴格小於", (job, rate) => {
  const save = city();
  save.chenxi.job = job;
  expect(captureRate(save)).toBe(rate);
  expect(rollCapture(save, "shuoxin", 2, () => rate).save).toBe(save);
  const result = rollCapture(save, "shuoxin", 2, () => rate - 0.0001);
  expect(result).toMatchObject({
    captured: true,
    rate,
    destination: "party",
    beast: testBeast("shuoxin", 2, 0, "b2"),
  });
  expect(result.save.chenxi.party).toEqual([save.chenxi.beast, result.beast]);
  expect(result.save.chenxi.beast).toEqual(save.chenxi.beast);
  expect(result.save.chenxi.economy.gear.beastEquipped).toEqual({});
});

it("野生等級限制與滿隊收服去向", () => {
  const save = city();
  expect(rollCapture(save, "shuoxin", 0, () => 0).beast?.level).toBe(1);
  const full = withParty(
    save,
    Array.from({ length: 5 }, (_, index) =>
      testBeast("nixin", 1, 0, `b${index + 1}`),
    ),
  );
  const caught = rollCapture(full, "nixin", 40, () => 0);
  expect(caught).toMatchObject({
    destination: "house",
    beast: testBeast("nixin", 30, 0, "b6"),
  });
  expect(caught.save.chenxi.party).toEqual(full.chenxi.party);
  expect(caught.save.chenxi.economy.beastHouse).toEqual([caught.beast]);
});

it("遭遇池等於可收服的十種野生靈獸，含主力同種", () => {
  const save = city();
  expect([...wildPool].sort()).toEqual([...partyTuning.wildSpecies].sort());
  const reached = new Set<string>();
  for (const tile of [8, 16, 26, 33, 43, 47, 49, 51, 54]) {
    for (let index = 0; index < 100; index++) {
      const draws = [0.5, 0, index / 100];
      const enemy = encounter({ ...save, boardTile: tile }, () =>
        draws.shift()!,
      );
      expect(isWildCapturable(enemy.species!)).toBe(true);
      reached.add(enemy.species!);
    }
  }
  expect([...reached].sort()).toEqual([...wildPool].sort());
  const draws = [0.5, 0, 0];
  expect(
    encounter({ ...save, boardTile: 33 }, () => draws.shift()!).species,
  ).toBe(save.chenxi.beast?.species);
  for (const species of ["xishu", "lieleng", "zhangmu"] as const) {
    expect(isWildCapturable(species)).toBe(false);
    expect(rollCapture(save, species, 2, () => 0).save).toBe(save);
  }
  expect(isWildCapturable("墨環")).toBe(false);
});
