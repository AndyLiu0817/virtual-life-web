import { careerTuning } from "../data/career-tuning";
import {
  chenxiJobEvents,
  type JobEvent,
  type JobEventChoice,
} from "../data/chenxi-job-events";
import { changeValue, pick } from "./deities";
import type { Stat } from "./opening";
import type { Save } from "./saves";

export const jobEventsFor = (job: string) =>
  chenxiJobEvents.filter((event) => event.job === job);

export function drawJobEvent(save: Save, random = Math.random) {
  const pool = jobEventsFor(save.chenxi.job);
  if (!pool.length) return null;
  return pick(pool, random);
}

export const jobEventDue = (random = Math.random) =>
  random() < careerTuning.jobEventChance;

export function resolveJobEvent(save: Save, event: JobEvent, index: number) {
  const choice = event.choices[index];
  if (!choice) return null;
  return applyJobChoice(save, choice);
}

function applyJobChoice(save: Save, choice: JobEventChoice) {
  let next = save;
  const changes: { target: Stat | "cash"; amount: number }[] = [];
  if (choice.cash) {
    const changed = changeValue(next, "cash", choice.cash);
    next = changed.save;
    changes.push(changed.change);
  }
  for (const [stat, amount] of Object.entries(choice.stats ?? {})) {
    const changed = changeValue(next, stat as Stat, amount);
    next = changed.save;
    changes.push(changed.change);
  }
  return { save: next, text: choice.text, changes };
}
