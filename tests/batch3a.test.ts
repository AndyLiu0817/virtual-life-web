import { expect, it } from "vitest";
import { majorIds, majors } from "../src/data/majors";
import { jobs } from "../src/data/chenxi-jobs";
import { schoolBoards } from "../src/data/school-board";
import {
  beforeRoll,
  diceCount,
  finishTurn,
  rollDice,
  stageFinished,
  turnaroundBonus,
  walkStep,
} from "../src/game/board";
import { enterChenxi, promotion } from "../src/game/chenxi";
import { canPropose } from "../src/game/chenxi-love";
import { chooseClub, playJuniorClubChoice } from "../src/game/clubs";
import { drawEvent, drawEventChoices } from "../src/game/events";
import { confess, drawDate, meetPartner, settleDate } from "../src/game/love";
import { collectStory } from "../src/game/main-story";
import {
  majorMatchesJob,
  qualifyingMajors,
  universityYear,
  yearlySkillAvailable,
} from "../src/game/majors";
import {
  minigameIds,
  pickSchoolMinigame,
  settleMinigame,
  type Minigame,
} from "../src/game/minigames";
import { juniorQuizReward } from "../src/game/questions";
import { importSave, type Save } from "../src/game/saves";
import { enterSchool, graduate } from "../src/game/school";
import { buyShopItem, resetShopVisit, shopStock } from "../src/game/shop";

const old = {
  version: 1,
  updatedAt: "2026-12-17T00:00:00.000Z",
  gender: "girl",
  name: "小晴",
  birthday: { month: 3, day: 21 },
  zodiac: "牡羊",
  season: "春季",
  bloodType: "A",
  stats: { intellect: 300, morality: 300, charm: 500, fitness: 300 },
  cash: 30_000,
  level: 1,
  experience: 0,
  cards: [],
  stage: "junior",
  turn: 0,
  education: null,
  hiddenJobUnlock: false,
  exams: [],
  children: [],
  deity: null,
  retrogradeTurns: 0,
  turnaroundTurns: 0,
};
const player = importSave(JSON.stringify(old));
const uni = enterSchool(player, "university");
const draws =
  (...rolls: number[]) =>
  () =>
    rolls.shift() ?? 0.5;

it("舊格式的新欄位在本體與所有快照預設一致，載入兩次結果相同", () => {
  const gsat = {
    kind: "gsat",
    items: [{ id: "gsat-old", answer: null, removed: null }],
  };
  const oldEntrance = {
    kind: "universityEntrance",
    items: Array.from({ length: 10 }, (_, i) => ({
      id: `old-${i}`,
      answer: i === 0 ? 1 : null,
      removed: null,
    })),
  };
  const gsatPending = {
    exams: [{ id: "gsat", correct: 6 }],
    examResultPending: true,
  };
  const restored = importSave(
    JSON.stringify({
      ...old,
      stage: "high",
      turn: 25,
      entranceAttempt: oldEntrance,
      stageSnapshots: {
        junior: old,
        high: { ...old, stage: "high", entranceAttempt: gsat, ...gsatPending },
        university: { ...old, stage: "university" },
      },
      chenxiStart: { ...old, stage: "chenxi", entranceAttempt: oldEntrance },
    }),
  );
  for (const save of [
    restored,
    restored.chenxiStart,
    ...Object.values(restored.stageSnapshots),
  ]) {
    expect(save).toMatchObject({
      entranceAttempt: null,
      entranceScores: null,
      major: null,
      majorSkillYear: null,
      schoolLastGame: {},
      examResultPending: false,
    });
  }
  expect(restored.stageSnapshots.high?.exams).toEqual(gsatPending.exams);
  expect(importSave(JSON.stringify(restored))).toEqual(restored);
});

it("大學每五回合升級，舊存檔在第 20 回合後走畢業流程", () => {
  expect([0, 4, 5, 9, 10, 14, 15, 19, 20, 39].map(universityYear)).toEqual([
    1, 1, 2, 2, 3, 3, 4, 4, 4, 4,
  ]);
  expect(stageFinished(schoolBoards.university, { ...uni, turn: 19 })).toBe(
    false,
  );
  for (const turn of [20, 39, 40]) {
    const save = importSave(
      JSON.stringify({ ...old, stage: "university", turn }),
    );
    expect(stageFinished(schoolBoards.university, save)).toBe(true);
    expect(graduate(save).ending).toBe("universityGraduate");
    expect(importSave(JSON.stringify(save))).toEqual(save);
  }
});

it.each([
  ["cs", { math: 80, science: 60 }],
  ["medicine", { science: 80, math: 60 }],
  ["law", { social: 80, language: 60 }],
  ["business", { math: 60, social: 60 }],
  ["art", { language: 60 }],
  ["sports", { math: 40 }],
] as const)("%s 各項門檻含等號", (id, boundary) => {
  const scores = { math: 0, science: 0, social: 0, language: 0, ...boundary };
  expect(qualifyingMajors(scores, { fitness: 250 })).toContain(id);
  for (const [subject, required] of Object.entries(boundary))
    expect(
      qualifyingMajors(
        { ...scores, [subject]: required - 1 },
        { fitness: 250 },
      ),
    ).not.toContain(id);
  if (id === "sports")
    expect(qualifyingMajors(scores, { fitness: 249 })).not.toContain(id);
});

it("資工和體育每學年一次，體育骰子的每一顆都受指定範圍約束", () => {
  for (const major of ["cs", "sports"] as const) {
    const save = { ...uni, major };
    expect(yearlySkillAvailable(save, major)).toBe(true);
    const used = { ...save, majorSkillYear: 1 };
    expect(yearlySkillAvailable({ ...used, turn: 4 }, major)).toBe(false);
    expect(yearlySkillAvailable({ ...used, turn: 5 }, major)).toBe(true);
    expect(yearlySkillAvailable({ ...save, stage: "high" }, major)).toBe(false);
  }
  expect(rollDice(2, draws(0, 0.999), [1, 3])).toEqual([1, 3]);
  expect(rollDice(2, draws(0, 0.999), [4, 6])).toEqual([4, 6]);
});

it("法律事件的兩個結果各從同一狀態計算，只領一次經驗和所選效果", () => {
  const save = { ...uni, major: "law" as const };
  const [first, second] = drawEventChoices(
    save,
    draws(0.8, 0.1, 0.175, 0, 0.1, 0.175, 0),
  );
  expect(first.outcome).toMatchObject({ kind: "good" });
  expect(second.outcome).toMatchObject({ kind: "good" });
  expect(second.outcome).not.toEqual(first.outcome);
  for (const candidate of [first, second]) {
    expect(candidate.save.experience).toBe(save.experience + 5);
    if (candidate.outcome.kind === "good") {
      const { target, amount } = candidate.outcome.change;
      const before = target === "cash" ? save.cash : save.stats[target];
      expect(
        target === "cash" ? candidate.save.cash : candidate.save.stats[target],
      ).toBe(before + amount);
    }
  }
  expect(drawEventChoices(save, draws(0, 0.1, 0))).toHaveLength(1);
});

it("醫學系減半並進位，商管系提高起點與現金獎勵，藝設系提高兩種遊戲獎勵", () => {
  const doctor = drawEvent(
    { ...uni, major: "medicine" },
    draws(0.8, 0.9, 0.175, 0.003),
  );
  expect(doctor.outcome).toMatchObject({
    kind: "bad",
    change: { target: "cash", amount: -151 },
  });
  const business = {
    ...uni,
    major: "business" as const,
    boardTile: 37,
    nextTile: 0,
  };
  expect(walkStep(schoolBoards.university, business, 1).reward).toBe(1200);
  expect(walkStep(schoolBoards.university, business, 2).reward).toBe(240);
  expect(drawEvent(business, draws(0.8, 0.1, 0.175, 0)).outcome).toMatchObject({
    kind: "good",
    change: { target: "cash", amount: 540 },
  });
  expect(
    settleMinigame({ ...uni, major: "art" }, "memory", {
      score: 8,
      elapsedMs: 1000,
    }),
  ).toMatchObject({ stat: 23, cash: 780 });
});

it("晨曦市保存科系，升遷加成須由玩家職業格明確啟用", () => {
  const city = enterChenxi(graduate({ ...uni, major: "business" }));
  expect(city.major).toBe("business");
  expect(city.chenxiStart?.major).toBe("business");
  for (const major of majorIds)
    for (const job of majors[major].jobs) {
      expect(jobs.some(({ name }) => name === job)).toBe(true);
      expect(majorMatchesJob(major, job)).toBe(true);
      expect(majorMatchesJob(null, job)).toBe(false);
    }
  const worker = {
    ...city,
    chenxi: { ...city.chenxi, job: "門市", jobLevel: 2 as const },
  };
  const probabilities = [0.74, 0.76, 0.94, 0.96];
  expect(
    probabilities.map(
      (n) => promotion(worker, 1200, () => n, { majorBonus: true }).result,
    ),
  ).toEqual(["up", "same", "same", "down"]);
  expect(
    probabilities.map((n) => promotion(worker, 1200, () => n).result),
  ).toEqual(["same", "same", "down", "down"]);
  const max = { ...worker, chenxi: { ...worker.chenxi, jobLevel: 3 as const } };
  expect(promotion(max, 1200, () => 0.74, { majorBonus: true }).result).toBe(
    "bonus",
  );
});

it("國中小考四種得分、社團四項選擇和跨次限購", () => {
  expect([0, 1, 2, 3].map(juniorQuizReward)).toEqual([
    { intellect: 4, cash: 50 },
    { intellect: 8, cash: 200 },
    { intellect: 11, cash: 350 },
    { intellect: 15, cash: 500 },
  ]);
  const club = chooseClub(player, "junior", "sports");
  expect(playJuniorClubChoice(club, "輕鬆參加")?.save).toMatchObject({
    cash: club.cash + 300,
    stats: { fitness: 310, charm: 506 },
  });
  expect(playJuniorClubChoice(club, "認真練習")?.save.stats.fitness).toBe(320);
  expect(playJuniorClubChoice(club, "拚命衝刺")?.save.stats.fitness).toBe(324);
  const transfer = playJuniorClubChoice(club, "轉社團", "study");
  expect(transfer?.save).toMatchObject({
    stats: club.stats,
    cash: club.cash,
    clubHistory: [{ stage: "junior", clubId: "study", visits: 1 }],
  });
  const shop = "high-shop-notes";
  const high = enterSchool(player, "high");
  const purchases = buyShopItem(buyShopItem(high, shop)!.save, shop)!.save;
  expect(shopStock(purchases).find(({ id }) => id === shop)?.remaining).toBe(0);
  expect(
    shopStock(resetShopVisit(purchases)).find(({ id }) => id === shop)
      ?.remaining,
  ).toBe(2);
});

it("一千次遊戲格抽選有全部遊戲且從未連續重複", () => {
  let seed = 77;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  let last: Minigame | undefined;
  const played = new Set<Minigame>();
  for (let i = 0; i < 1000; i++) {
    const next = pickSchoolMinigame(last, random);
    expect(next).not.toBe(last);
    last = next;
    played.add(next);
  }
  expect(played).toEqual(new Set(minigameIds));
});

it("重複水逆之後恰有三筆一萬元", () => {
  let save = finishTurn(beforeRoll(player, () => 0).save).save;
  save = finishTurn(beforeRoll(save, () => 0).save).save;
  save = finishTurn(save).save;
  const payments = [];
  for (let i = 0; i < 4; i++) {
    const paid = turnaroundBonus(save);
    payments.push(paid.cash - save.cash);
    save = finishTurn(paid).save;
  }
  expect(payments).toEqual([10_000, 10_000, 10_000, 0]);
});

it("五張大學故事可在 20 回內取得，交往可達滿值並在進城後求婚", () => {
  const board = schoolBoards.university;
  const steps = [1, 1, 5, 3, 2, 4, 2, 3, 5, 2, 2, 5, 2];
  let save: Save = beforeRoll(uni, () => 0).save;
  for (const distance of steps) {
    const count = diceCount(save);
    const results = count === 1 ? [distance] : [1, distance - 1];
    const rolled = rollDice(
      count,
      draws(...results.map((face) => (face - 0.5) / 6)),
    );
    for (let left = rolled.reduce((sum, die) => sum + die, 0); left > 0; left--)
      save = walkStep(board, save, left).save;
    const tile = board.tiles[save.boardTile];
    if (tile.kind === "story")
      save = collectStory(save, "university", save.boardTile).save;
    if (tile.kind === "love") {
      if (!save.partner) save = meetPartner(save, "chen_boyu");
      else {
        const questions = drawDate(save, () => 0.5);
        save = settleDate(
          save,
          questions.length,
          questions.map(({ id }) => id),
        ).save;
        save = confess(save)?.save ?? save;
      }
    }
    save = finishTurn(save).save;
  }
  expect(save.turn).toBeLessThan(20);
  expect(save.storyFragments).toEqual([
    "uni-1",
    "uni-2",
    "uni-3",
    "uni-4",
    "uni-5",
  ]);
  expect(save.affection).toBe(99);
  expect(canPropose(save)).toBe(false);
  expect(canPropose(enterChenxi(graduate(save)))).toBe(true);
});
