import { expect, it } from "vitest";
import { chenxiBoard } from "../src/data/chenxi-board";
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

it("第 3 回合結束時影登場，第二張線索強制邀請一次", () => {
  expect(shouldIntroduceShadow(seed(2))).toBe(false);
  expect(shouldIntroduceShadow(seed(3))).toBe(true);
  expect(shouldIntroduceShadow(seed(20))).toBe(true);
  expect(shouldIntroduceShadow(seed(20, { shadowIntroSeen: true }))).toBe(
    false,
  );
  expect(shouldInvite(seed(15, { awakened: true }, 1))).toBe(false);
  expect(shouldInvite(seed(15, { awakened: true }, 2))).toBe(true);
  expect(
    shouldInvite(seed(15, { awakened: true, gangChoice: "join" }, 2)),
  ).toBe(false);
});

it("第 5 回合開始時達到覺醒門檻，已覺醒就不再觸發", () => {
  expect(chenxiMainline.awakenTurn).toBe(4);
  expect(chenxiMainline.shadowIntroTurn).toBeLessThan(
    chenxiMainline.awakenTurn,
  );
  expect(chenxiMainline.awakenTurn).toBeLessThan(chenxiBoard.turns);
  expect(seed(4).turn + 1).toBe(5);
  expect(shouldAwaken(seed(3))).toBe(false);
  expect(shouldAwaken(seed(4))).toBe(true);
  expect(shouldAwaken(seed(5))).toBe(true);
  expect(shouldAwaken(seed(4, { awakened: true }))).toBe(false);
  expect(shouldAwaken(seed(60, { awakened: true }))).toBe(false);
});

it("未覺醒但已有靈獸仍補播，已覺醒但缺靈獸只補選", () => {
  const unawakened = seed(4);
  const withBeast = {
    ...unawakened,
    chenxi: {
      ...unawakened.chenxi,
      beast: { id: "b1", species: starters[0], level: 1, xp: 0 },
    },
  };
  expect(shouldAwaken(withBeast)).toBe(true);
  expect(needsOpeningBeast(withBeast)).toBe(false);

  const withoutBeast = seed(4, { awakened: true });
  expect(shouldAwaken(withoutBeast)).toBe(false);
  expect(needsOpeningBeast(withoutBeast)).toBe(true);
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
  const boundaries = {
    shadowIntro: [
      "你在轉角差點撞上一個人。",
      "街上人來人往。沒有人再多看你一眼。",
    ],
    awakenMarket: [
      "星光夜市的人很多，烤肉煙一路飄到巷口。",
      "光在面前裂成三道，像有什麼東西，正等你叫它的名字。",
    ],
    awakenBeast: [
      "你伸手。三道光收成一道，落在你掌心。",
      "你再看時，屋簷上已經沒有人。",
    ],
    awakenBookstore: [
      "書香街的巷子很窄。一間舊書店，燈只亮了一半。",
      "有什麼事，來這間店。門，我替你留著。",
    ],
    policeAsk: ["還有一件事。", "這是你醒了以後，第一個要自己承擔的選擇。"],
    policeYes: [
      "交給警察。他們不該就這樣走掉。",
      "胸口那團熱還在。這次比較穩，像 {靈獸} 也在聽。",
    ],
    policeNo: [
      "……不要交。我總覺得，交了也沒有用。",
      "{靈獸}靠著你的小腿。你摸了摸它，一時說不出話。",
    ],
    invite: [
      "巷口的路燈閃了一下。影靠在牆邊，像等了很久，又像剛巧路過。",
      "怎麼樣。要進來嗎。",
    ],
    inviteJoin: [
      "……如果這樣能找到我爸，我進。",
      "他從巷口離開，背影比第一次遇見時更近，也更說不準。",
    ],
    inviteRefuse: [
      "不用了。我不會進去。",
      "他走的時候沒有回頭。路燈又閃了一下，巷子裡只剩你和 {靈獸}。",
    ],
    duelReveal: [
      "靠近一點看看。",
      "來吧。讓我看看，你那天晚上的光，是不是只有那一次。",
    ],
    duelClue: [
      "影轉身要走，一張摺過的紙從他外套裡滑出來。",
      "他沒有再搶回去。你把它撿起來。",
    ],
    waverOpen: ["又是你。", "想歸想。出招還是不會停。"],
    waverWin: ["第三回了。", "下次見面，我還是對手。這句，暫時還是真的。"],
    waverLoss: [
      "你也會輸。這比較像話。",
      "走吧。今天不想收你的錢。——算了，還是收。規則是規則。",
    ],
    afterWin: ["又輸。我開始討厭這個數字了。", "拿去。這次我沒有要解釋。"],
    afterLoss: [
      "這場算我的。別用剛才那種表情。",
      "你不是完了。只是今天比較慢。走。",
    ],
  };
  for (const key of Object.keys(counts) as (keyof typeof counts)[]) {
    const { lines } = scenes[key];
    expect(lines).toHaveLength(counts[key]);
    expect(lines[0]).toMatchObject({ text: boundaries[key][0] });
    expect(lines.at(-1)).toMatchObject({ text: boundaries[key][1] });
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
    chenxi: { ...city.chenxi, beast: { id: "b1", species, level: 10, xp: 0 } },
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
          beast: { id: "b1", species: starters[0], level: 1, xp: 0 },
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
