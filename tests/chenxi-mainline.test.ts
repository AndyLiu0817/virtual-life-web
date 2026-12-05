import { expect, it } from "vitest";
import * as scenes from "../src/data/chenxi-mainline-script";
import { chenxiMainline } from "../src/data/chenxi-mainline";
import { starters, beasts } from "../src/data/beasts";
import { enterChenxi } from "../src/game/chenxi";
import {
  mainlineFlags,
  needsOpeningBeast,
  shadowRevealBranch,
  shouldAwaken,
  shouldIntroduceShadow,
  shouldInvite,
} from "../src/game/chenxi-mainline";
import {
  expandScript,
  nextClue,
  scriptVars,
  storyLanding,
} from "../src/game/chenxi-story";
import { createSave, importSave, SAVE_VERSION } from "../src/game/saves";

const city = enterChenxi(
  createSave({
    name: "林小晴",
    gender: "girl",
    birthday: { month: 3, day: 14 },
    bloodType: "A",
  }),
);
const seed = (
  turn: number,
  flags: Partial<typeof city.chenxi.story> = {},
  clues = 0,
) => ({
  ...city,
  turn,
  chenxi: { ...city.chenxi, clues, story: { ...city.chenxi.story, ...flags } },
});

it("讀取版本 1 舊存檔與影的街區", () => {
  const save = importSave(
    JSON.stringify({
      ...city,
      chenxi: {
        districts: { 1: { owner: "shadow", level: 2, invested: 12000 } },
        story: { dreamsSeen: 1 },
        clues: 1,
      },
    }),
  );
  expect(SAVE_VERSION).toBe(1);
  expect(save.chenxi.shadow).toEqual(city.chenxi.shadow);
  expect(save.chenxi.story).toMatchObject({
    shadowIntroSeen: false,
    policeChoice: null,
    gangChoice: null,
    dreamsSeen: 1,
  });
  expect(save.chenxi.clues).toBe(1);
  expect(save.chenxi.districts[1].owner).toBe("shadow");
});

it("在第 3 與第 15 回合插播，第二張線索強制邀請一次", () => {
  expect(shouldIntroduceShadow(seed(2))).toBe(false);
  expect(shouldIntroduceShadow(seed(3))).toBe(true);
  expect(shouldIntroduceShadow(seed(20))).toBe(true);
  expect(shouldIntroduceShadow(seed(20, { shadowIntroSeen: true }))).toBe(
    false,
  );
  expect(shouldAwaken(seed(14))).toBe(false);
  expect(shouldAwaken(seed(15))).toBe(true);
  expect(shouldAwaken(seed(15, { awakened: true }))).toBe(false);
  expect(shouldInvite(seed(15, { awakened: true }, 1))).toBe(false);
  expect(shouldInvite(seed(15, { awakened: true }, 2))).toBe(true);
  expect(
    shouldInvite(seed(15, { awakened: true, gangChoice: "join" }, 2)),
  ).toBe(false);
});

it("覺醒後才給線索，首張附老林來訪", () => {
  expect(storyLanding(seed(30)).scenes.map(({ id }) => id)).toEqual(["dream1"]);
  expect(
    storyLanding(seed(15, { awakened: true })).scenes.map(({ id }) => id),
  ).toEqual(["clue1", "visit"]);
  expect(nextClue(seed(15, {}, 2))?.scenes.map(({ id }) => id)).toEqual([
    "clue3",
  ]);
  expect(nextClue(seed(15, {}, 3))).toBeNull();
});

it("劇本切分依附錄，並代入進化後的名字", () => {
  const counts = {
    shadowIntro: 6,
    awakenMarket: 24,
    awakenBeast: 20,
    awakenBookstore: 24,
    policeAsk: 4,
    policeYes: 9,
    policeNo: 9,
    invite: 10,
    inviteJoin: 9,
    inviteRefuse: 7,
    duelReveal: 4,
    duelClue: 3,
    waverOpen: 4,
    waverWin: 10,
    waverLoss: 3,
    afterWin: 2,
    afterLoss: 2,
  } as const;
  for (const key of Object.keys(counts) as (keyof typeof counts)[]) {
    expect(scenes[key].lines).toHaveLength(counts[key]);
    expect(JSON.stringify(scenes[key])).not.toContain("{影真名}");
  }
  for (const rotation of [
    scenes.duelOpen,
    scenes.duelLoss,
    scenes.duelWin,
    scenes.afterOpen,
  ]) {
    expect(rotation).toHaveLength(rotation === scenes.afterOpen ? 3 : 4);
    expect(rotation.every(({ lines }) => lines.length === 1)).toBe(true);
  }
  const species = starters[0];
  const save = {
    ...city,
    chenxi: { ...city.chenxi, beast: { species, level: 10, xp: 0 } },
  };
  expect(expandScript(scenes.awakenBeast, scriptVars(save))[1].text).toBe(
    `${beasts[species].names[1]}就這樣出現了。像本來就該在那裡。`,
  );
});

it("開局選擇模式與結局掛鉤", () => {
  expect(needsOpeningBeast(city)).toBe(false);
  expect(needsOpeningBeast(seed(15, { awakened: true }))).toBe(true);
  const config = chenxiMainline as { beastChoice: "opening" | "awakening" };
  try {
    config.beastChoice = "opening";
    expect(needsOpeningBeast(city)).toBe(true);
    expect(
      needsOpeningBeast({
        ...city,
        chenxi: {
          ...city.chenxi,
          beast: { species: starters[0], level: 1, xp: 0 },
        },
      }),
    ).toBe(false);
  } finally {
    config.beastChoice = "awakening";
  }
  const save = seed(20, {
    policeChoice: "police",
    gangChoice: "join",
    familyChoice: "silent",
  });
  expect(shadowRevealBranch(save)).toBe("accepted");
  expect(shadowRevealBranch(city)).toBe("refused");
  expect(mainlineFlags(save)).toEqual({
    policeChoice: "police",
    gangChoice: "join",
    familyChoice: "silent",
    shadowWins: 0,
  });
});
