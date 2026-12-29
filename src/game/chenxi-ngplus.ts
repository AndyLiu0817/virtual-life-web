import { chenxiCosmetics, chenxiPlusTuning } from "../data/chenxi-plus-tuning";
import { chenxiBoard } from "../data/chenxi-board";
import {
  fallbackJob,
  freshman,
  jobByName,
  jobs,
  type ChenxiJob,
} from "../data/chenxi-jobs";
import { STAT_LABELS, type Stat } from "./opening";
import type { Save } from "./saves";

export type ChenxiReplayOptions = {
  ngPlus?: boolean;
  pastJob?: string | null;
  jobLock?: boolean;
  turnLimit?: boolean;
};

const stats = Object.keys(STAT_LABELS) as Stat[];

export function reachedJobs(save: Save) {
  const names = new Set<string>([
    ...Object.keys(save.chenxi.history),
    save.chenxi.job,
  ]);
  names.delete(freshman);
  return jobs.map(({ name }) => name).filter((name) => names.has(name));
}

export function inheritStats(entry: Save["stats"], last: Save["stats"]) {
  const ratio = chenxiPlusTuning.ngPlus.statInherit;
  return Object.fromEntries(
    stats.map((stat) => {
      const gained = Math.max(0, last[stat] - entry[stat]);
      return [
        stat,
        Math.min(last[stat], entry[stat] + Math.floor(gained * ratio)),
      ];
    }),
  ) as Save["stats"];
}

export function jobAncestors(name: string, seen = new Set<string>()): string[] {
  if (seen.has(name)) return [];
  seen.add(name);
  const job = jobs.find((entry) => entry.name === name);
  if (!job) return [name];
  const parents =
    job.experience?.map(([prior]) => prior) ??
    (job.tier === 1
      ? [freshman]
      : job.finalRequirements
        ? jobs.filter((entry) => entry.tier === 4).map((entry) => entry.name)
        : []);
  return [
    ...new Set([
      ...parents.flatMap((prior) => jobAncestors(prior, seen)),
      name,
    ]),
  ];
}

export function jobLockAllows(save: Save, job: ChenxiJob) {
  const lock = save.chenxi.ngPlus?.jobLock;
  if (!lock) return true;
  if (job.name === freshman || job.name === fallbackJob || job.name === lock)
    return true;
  return jobAncestors(lock).includes(job.name);
}

export function chenxiTurnLimit(save: Save) {
  return save.chenxi.ngPlus?.turnLimit ?? chenxiBoard.turns;
}

export function applyNgPlus(
  start: Save,
  last: Save,
  options: ChenxiReplayOptions,
): Save {
  if (!options.ngPlus) return start;
  const pastJob =
    options.pastJob && reachedJobs(last).includes(options.pastJob)
      ? options.pastJob
      : null;
  const previousRun = last.chenxi.ngPlus?.run ?? 0;
  return {
    ...start,
    stats: inheritStats(start.stats, last.stats),
    chenxi: {
      ...start.chenxi,
      ngPlus: {
        pastJob,
        jobLock: options.jobLock && pastJob ? pastJob : null,
        turnLimit: options.turnLimit
          ? chenxiPlusTuning.ngPlus.limitedTurns
          : null,
        run: previousRun + 1,
      },
    },
  };
}

export function ngPlusCosmetics(save: Save, collectionJobs: number) {
  if (!save.chenxi.ngPlus || save.chenxi.result.outcome !== "cleared")
    return [] as string[];
  const unlocked: string[] = ["cosmetic-ngplus"];
  if (save.chenxi.ngPlus.jobLock) unlocked.push("cosmetic-job-lock");
  if (save.chenxi.ngPlus.turnLimit) unlocked.push("cosmetic-turn-limit");
  if (collectionJobs >= 21) unlocked.push("cosmetic-collector");
  return unlocked.filter((id) => id in chenxiCosmetics);
}

export function pastJobLabel(save: Save) {
  const past = save.chenxi.ngPlus?.pastJob;
  if (!past) return "";
  const skill = jobByName(past).skill;
  return skill ? `前世職業・${past}（${skill}）` : `前世職業・${past}`;
}
