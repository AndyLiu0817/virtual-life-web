import { describe, expect, it } from "vitest";
import { chenxiPlusTuning } from "../src/data/chenxi-plus-tuning";
import { restartChenxi } from "../src/game/boss-flow";
import { enterChenxi, jobRestriction, salary } from "../src/game/chenxi";
import {
  applyMinigamePlus,
  streakBonusRate,
  takeMinigameStake,
} from "../src/game/chenxi-minigame-plus";
import {
  applyNgPlus,
  chenxiTurnLimit,
  inheritStats,
  jobLockAllows,
  reachedJobs,
} from "../src/game/chenxi-ngplus";
import { holdsJob } from "../src/game/chenxi-perks";
import { settleCommute } from "../src/game/chenxi-commute";
import { createSave, importSave, exportSave } from "../src/game/saves";
import { jobByName } from "../src/data/chenxi-jobs";
import { withOutcome, defeatBoss } from "../src/game/boss-flow";
import { qualifiedBossFixture } from "./boss-fixtures";

const city = enterChenxi({
  ...createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
  stage: "graduated",
  education: "university",
  cash: 20_000,
  stats: { intellect: 400, morality: 400, charm: 400, fitness: 400 },
});

describe("小遊戲加碼與連勝", () => {
  it("押金不足不能加碼，成功加倍並累積連勝", () => {
    expect(takeMinigameStake({ ...city, cash: 100 }).cash).toBe(100);
    const opening = {
      ...city,
      cash: 20_000,
      chenxi: { ...city.chenxi, gameStreak: 1 },
    };
    const staked = takeMinigameStake(opening);
    expect(staked.cash).toBe(20_000 - chenxiPlusTuning.minigame.stakeCash);
    const settled = settleCommute(staked, "S", () => 0).save;
    const plus = applyMinigamePlus(opening, settled, "S", true);
    expect(plus.save.cash).toBeGreaterThan(opening.cash + 9000);
    expect(plus.save.chenxi.gameStreak).toBe(2);
    expect(plus.notes.join("")).toContain("加碼成功");
    expect(streakBonusRate(2)).toBe(chenxiPlusTuning.minigame.streakBonusPer);
  });

  it("非 S 級會中斷連勝並失去押金", () => {
    const opening = { ...city, chenxi: { ...city.chenxi, gameStreak: 3 } };
    const staked = takeMinigameStake(opening);
    const settled = settleCommute(staked, "B", () => 0).save;
    const plus = applyMinigamePlus(opening, settled, "B", true);
    expect(plus.save.chenxi.gameStreak).toBe(0);
    expect(plus.save.cash).toBe(
      opening.cash - chenxiPlusTuning.minigame.stakeCash + 3000,
    );
    expect(plus.notes.join("")).toContain("加碼失敗");
  });
});

describe("二週目繼承", () => {
  it("舊存檔沒有新欄位仍可讀，一般重玩維持原樣", () => {
    const raw = JSON.parse(exportSave(city));
    delete raw.chenxi.gameStreak;
    delete raw.chenxi.ngPlus;
    const loaded = importSave(JSON.stringify(raw));
    expect(loaded.chenxi.gameStreak).toBe(0);
    expect(loaded.chenxi.ngPlus).toBeNull();
    const cleared = withOutcome(defeatBoss(qualifiedBossFixture()), "cleared");
    const replay = restartChenxi(cleared);
    expect(replay.chenxi.ngPlus).toBeNull();
    expect(replay.stats).toEqual(cleared.chenxiStart!.stats);
  });

  it("二週目繼承部分四維、前世職業與挑戰限制", () => {
    const last = {
      ...city,
      stats: { intellect: 800, morality: 800, charm: 800, fitness: 800 },
      chenxi: {
        ...city.chenxi,
        job: "廚師",
        history: { 廚師: 2 as const },
      },
    };
    expect(reachedJobs(last)).toContain("廚師");
    const inherited = inheritStats(city.stats, last.stats);
    expect(inherited.intellect).toBe(
      city.stats.intellect +
        Math.floor((last.stats.intellect - city.stats.intellect) * 0.25),
    );
    const next = applyNgPlus(city, last, {
      ngPlus: true,
      pastJob: "廚師",
      jobLock: true,
      turnLimit: true,
    });
    expect(next.stats).toEqual(inherited);
    expect(next.chenxi.ngPlus).toMatchObject({
      pastJob: "廚師",
      jobLock: "廚師",
      turnLimit: 45,
      run: 1,
    });
    expect(chenxiTurnLimit(next)).toBe(45);
    expect(holdsJob(next, "廚師")).toBe(true);
    expect(jobLockAllows(next, jobByName("廚師"))).toBe(true);
    expect(jobRestriction(next, jobByName("律師"))).toBe("本週目限定職業");
    expect(
      salary({ ...next, chenxi: { ...next.chenxi, job: "助理" } }),
    ).toBeGreaterThan(0);
  });
});
