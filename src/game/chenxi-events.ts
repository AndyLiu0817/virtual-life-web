import { chenxiEvent } from "../data/chenxi-economy";
import { chenxiStories } from "../data/chenxi-events";
import { jobByName } from "../data/chenxi-jobs";
import { perkJobs } from "./chenxi-perks";
import {
  activeDeity,
  changeValue,
  pick,
  randomInt,
  randomStat,
  type ValueChange,
  chenxiGoodDeities,
} from "./deities";
import { drawEventDeity, goodChance, type EventOutcome } from "./events";
import type { Save } from "./saves";

export function drawChenxiEvent(
  initial: Save,
  random = Math.random,
): {
  save: Save;
  outcome: EventOutcome;
  jobBonus?: ValueChange;
  cashLoss?: number;
} {
  const save = {
    ...initial,
    experience: initial.experience + chenxiEvent.experience,
  };
  let result: { save: Save; outcome: EventOutcome; cashLoss?: number };
  if (random() < chenxiEvent.deityChance) {
    result = drawEventDeity(save, random, chenxiGoodDeities);
  } else {
    const kind = random() < goodChance(save) ? "good" : "bad";
    const story = pick(chenxiStories[kind], random);
    if (kind === "bad" && activeDeity(save)?.id === "guard-lion")
      return { save, outcome: { kind: "protected", story } };

    const target = story.reward === "cash" ? "cash" : randomStat(random);
    const [min, max] = chenxiEvent[story.reward][kind];
    const amount = randomInt(min, max, random) * chenxiEvent.multiplier;
    const changed = changeValue(
      save,
      target,
      kind === "good" ? amount : -amount,
    );
    result = {
      save: changed.save,
      cashLoss: kind === "bad" && target === "cash" ? amount : undefined,
      outcome: { kind, story, change: changed.change },
    };
  }
  return applyEventJobBonus(result);
}

export function applyEventJobBonus<T extends { save: Save }>(
  result: T,
): T & { jobBonus?: ValueChange } {
  let next = result;
  let jobBonus: ValueChange | undefined;
  for (const name of perkJobs(result.save)) {
    const job = jobByName(name);
    const stat =
      job.skill === "事件四維加成" &&
      chenxiEvent.jobStat[job.name as keyof typeof chenxiEvent.jobStat];
    if (!stat) continue;
    const bonus = changeValue(next.save, stat, chenxiEvent.jobBonus);
    next = { ...next, save: bonus.save };
    jobBonus = bonus.change;
  }
  return jobBonus ? { ...next, jobBonus } : result;
}
