import { careerLapDefaults, careerTuning } from "../data/career-tuning";
import { jobByName } from "../data/chenxi-jobs";
import { majorMatchesJob } from "./majors";
import { paySalary, salary, type JobLevel } from "./chenxi";
import { ownedDistricts } from "./chenxi";
import type { Save } from "./saves";

export type CareerLap = Save["chenxi"]["careerLap"];
export type PromotionResult = "up" | "down" | "same" | "bonus";

export const emptyCareerLap = careerLapDefaults;

export function withCareerLap(save: Save, patch: Partial<CareerLap>): Save {
  return {
    ...save,
    chenxi: {
      ...save.chenxi,
      careerLap: {
        ...(save.chenxi.careerLap ?? careerLapDefaults()),
        ...patch,
      },
    },
  };
}

export function noteLapSalary(save: Save, amount: number): Save {
  return withCareerLap(save, {
    salary: (save.chenxi.careerLap?.salary ?? 0) + amount,
  });
}

export function noteLapBattle(save: Save, won: boolean): Save {
  const lap = save.chenxi.careerLap ?? careerLapDefaults();
  return withCareerLap(save, {
    battleWins: lap.battleWins + Number(won),
    battleLosses: lap.battleLosses + Number(!won),
  });
}

export function hospitalStay(job: string) {
  return job === "醫師" || job === "靈醫"
    ? careerTuning.doctorHospitalTurns
    : careerTuning.hospitalTurns;
}

export function admitHospital(save: Save): Save {
  const stay = hospitalStay(save.chenxi.job);
  return {
    ...save,
    chenxi: {
      ...save.chenxi,
      hospitalTurns: Math.max(save.chenxi.hospitalTurns ?? 0, stay),
    },
  };
}

export function lapScore(save: Save) {
  const lap = save.chenxi.careerLap ?? careerLapDefaults();
  let score = 0;
  if (careerTuning.decentSalary && lap.salary > 0) score++;
  if (lap.battleWins >= careerTuning.decentBattleWins) score++;
  if (ownedDistricts(save) >= careerTuning.decentProperties) score++;
  if (careerTuning.decentCashHold && save.cash >= lap.cashAtLap) score++;
  return score;
}

export function lapSummary(save: Save) {
  const lap = save.chenxi.careerLap ?? careerLapDefaults();
  return [
    `本圈薪水 ${lap.salary.toLocaleString("zh-TW")} 元`,
    `勝場 ${lap.battleWins}`,
    `街區 ${ownedDistricts(save)}`,
    `現金 ${save.cash.toLocaleString("zh-TW")} 元`,
  ].join("・");
}

export function evaluateStartPromotion(save: Save) {
  const { job, jobLevel } = save.chenxi;
  const careerLap = save.chenxi.careerLap ?? careerLapDefaults();
  const score = lapScore(save);
  const need = majorMatchesJob(save.major, job)
    ? careerTuning.majorPromoteScore
    : careerTuning.promoteScore;
  const decent = score >= need;
  const clearlyBad =
    score === 0 &&
    jobLevel > 1 &&
    careerLap.battleLosses >= careerTuning.demoteMinLosses &&
    careerLap.cashAtLap > 0 &&
    save.cash < careerLap.cashAtLap * careerTuning.demoteCashRatio;
  const reset = {
    ...save,
    chenxi: {
      ...save.chenxi,
      careerLap: { ...careerLapDefaults(), cashAtLap: save.cash },
    },
  };
  if (decent && jobLevel === 3) {
    const bonus = paySalary(reset, salary(reset), false);
    return {
      save: {
        ...bonus.save,
        chenxi: {
          ...bonus.save.chenxi,
          careerLap: { ...careerLapDefaults(), cashAtLap: bonus.save.cash },
        },
      },
      result: "bonus" as const,
      bonus,
      score,
      summary: lapSummary(save),
    };
  }
  const nextLevel = (
    decent
      ? Math.min(3, jobLevel + 1)
      : clearlyBad
        ? Math.max(1, jobLevel - 1)
        : jobLevel
  ) as JobLevel;
  const result: PromotionResult =
    nextLevel > jobLevel ? "up" : nextLevel < jobLevel ? "down" : "same";
  const history =
    result === "down"
      ? {
          ...reset.chenxi.history,
          [job]: Math.max(reset.chenxi.history[job] ?? 0, jobLevel) as JobLevel,
        }
      : reset.chenxi.history;
  return {
    save: {
      ...reset,
      chenxi: { ...reset.chenxi, jobLevel: nextLevel, history },
    },
    result,
    score,
    summary: lapSummary(save),
  };
}

export function promotionHeading(result: PromotionResult, save: Save) {
  const labels = {
    up: "升職",
    down: "降職",
    same: "職級維持",
    bonus: "績優獎金",
  };
  return `${labels[result]}・${jobByName(save.chenxi.job).titles[save.chenxi.jobLevel - 1]}`;
}
