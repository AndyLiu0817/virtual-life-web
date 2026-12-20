import { expect, it } from "vitest";
import { chenxiBoard } from "../src/data/chenxi-board";
import { chenxiLove, familyEvents } from "../src/data/chenxi-story";
import { partnerIds, partners } from "../src/data/love-partners";
import {
  canPropose,
  chooseFamily,
  drawFamilySupport,
  marry,
  settleFamilyEvent,
  shouldAskFamily,
} from "../src/game/chenxi-love";
import { chenxiStep, enterChenxi, finishChenxiTurn } from "../src/game/chenxi";
import {
  breakUp,
  canDate,
  confess,
  drawDate,
  isRomanceStage,
  meetPartner,
} from "../src/game/love";
import { createSave, type Save } from "../src/game/saves";

const university: Save = {
  ...createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
  stage: "university",
  cash: 100000,
  stats: { morality: 9995, fitness: 100, intellect: 100, charm: 9999 },
};
const id = partnerIds.find((id) => partners[id].gender === "boy")!;
const dating = {
  ...meetPartner(university, id),
  dating: true,
  affection: chenxiLove.proposeAffection,
};
const city = enterChenxi(dating);

it("晨曦市與大學延續相同的交往規則，原有對象及愛情度跨階段保留", () => {
  expect(city).toMatchObject({
    partner: id,
    dating: true,
    affection: chenxiLove.proposeAffection,
  });
  expect(isRomanceStage(university)).toBe(true);
  expect(isRomanceStage(city)).toBe(true);
  expect(isRomanceStage({ ...city, stage: "high" })).toBe(false);
  for (const tile of chenxiLove.tiles)
    expect(chenxiBoard.tiles[tile].kind).toBe("love");
  const single = breakUp(city);
  expect(single).toMatchObject({ dating: false, partner: null, affection: 0 });
  const met = meetPartner(single, id);
  expect(met.cash).toBe(single.cash - partners[id].fee);
  expect(canDate(met)).toBe(true);
  expect(drawDate(met, () => 0)).toHaveLength(3);
  expect(confess({ ...met, affection: 60 })?.save.dating).toBe(true);
});

it("愛情度和現金須達門檻，婚後保留交往資料並鎖住交往對象", () => {
  expect(
    canPropose({ ...city, affection: chenxiLove.proposeAffection - 1 }),
  ).toBe(false);
  expect(canPropose(city)).toBe(true);
  const short = { ...city, cash: chenxiLove.weddingFee - 1 };
  expect(marry(short)).toBe(short);
  const married = marry({ ...city, cash: chenxiLove.weddingFee });
  expect(married).toMatchObject({
    cash: 0,
    spouse: id,
    marriage: { turn: city.turn, partner: id },
    affection: city.affection,
    dating: true,
    partner: id,
  });
  expect(canPropose(married)).toBe(false);
  expect(breakUp(married)).toBe(married);
  const noPartner = { ...married, partner: null };
  expect(meetPartner(noPartner, id)).toBe(noPartner);
});

it("每回合薪水採對象薪水，經過起點提升四維且保留上限", () => {
  for (const id of partnerIds) {
    const married = {
      ...city,
      spouse: id,
      partner: id,
      turn: chenxiBoard.turns - 1,
    };
    expect(finishChenxiTurn(married).cash).toBe(
      city.cash + partners[id].salary,
    );
    const stopped = { ...married, turn: chenxiBoard.turns };
    expect(finishChenxiTurn(stopped)).toBe(stopped);
  }
  expect(
    [...new Set(Object.values(partners).map(({ salary }) => salary))].sort(
      (a, b) => a - b,
    ),
  ).toEqual([2400, 4500, 7500, 12000]);
  const before = { ...city, boardTile: 47, previousTile: 46 };
  expect(chenxiStep(before, 2).save.stats).toEqual(before.stats);
  const move = chenxiStep({ ...before, spouse: id }, 2);
  expect(move.steps).toBe(1);
  expect(move.spouseBonus).toBe(chenxiLove.spouseStat);
  expect(move.save.stats).toEqual({
    morality: 9999,
    charm: 9999,
    fitness: before.stats.fitness + chenxiLove.spouseStat,
    intellect: before.stats.intellect + chenxiLove.spouseStat,
  });
});

it("家庭選擇只出現一次，婚後告知才出現支持對白", () => {
  expect(shouldAskFamily(city)).toBe(false);
  const clue = { ...city, chenxi: { ...city.chenxi, clues: 1 } };
  expect(shouldAskFamily(breakUp(clue))).toBe(false);
  expect(shouldAskFamily(clue)).toBe(true);
  const married = marry(clue);
  expect(shouldAskFamily(married)).toBe(true);
  for (const choice of ["told", "silent"] as const) {
    const chosen = chooseFamily(married, choice);
    expect(chosen.chenxi.story.familyChoice).toBe(choice);
    expect(shouldAskFamily(chosen)).toBe(false);
    expect(chooseFamily(chosen, choice)).toBe(chosen);
    expect(!!drawFamilySupport(chosen, () => 0.99)).toBe(choice === "told");
  }
  expect(
    drawFamilySupport(chooseFamily(clue, "told"), () => 0),
  ).toBeUndefined();
  expect(new Set(familyEvents.map(({ id }) => id)).size).toBe(
    familyEvents.length,
  );
  familyEvents.forEach((event, index) => {
    const result = settleFamilyEvent(
      { ...married, stats: { ...married.stats, charm: 100 } },
      () => index / familyEvents.length,
    );
    expect(result.event).toBe(event);
    expect(result.change.amount).toBe(chenxiLove.family[event.reward]);
  });
});
