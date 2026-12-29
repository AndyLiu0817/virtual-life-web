import {
  choiceEvents,
  type EventChoice,
  type EventChoices,
} from "../data/choice-events";
import { majorTuning } from "../data/majors";
import highEvents from "../data/high-events.json" with { type: "json" };
import universityEvents from "../data/university-events.json" with { type: "json" };
import juniorEvents from "../data/junior-events.json" with { type: "json" };
import {
  activeDeity,
  badDeities,
  changeValue,
  deities,
  chenxiGoodDeities,
  goodDeities,
  pick,
  randomInt,
  randomStat,
  type DeityId,
  type ValueChange,
} from "./deities";
import { getParty } from "./beast-party";
import type { Save } from "./saves";

export interface Story {
  id: string;
  scene: string;
  npc: string;
  title: string;
  text: string;
  reward: "cash" | "stat";
}

export const schoolStories = {
  junior: juniorEvents,
  high: highEvents,
  university: universityEvents,
} as Record<"junior" | "high" | "university", Record<"good" | "bad", Story[]>>;

export type EventOutcome =
  | { kind: "deity" | "offering"; id: DeityId }
  | { kind: "card"; story: Story }
  | { kind: "protected"; story: Story }
  | ({ kind: "good" | "bad"; story: Story } & (
      | { change: ValueChange }
      | { changes: ValueChange[]; text: string }
      | { pending: true }
    ));

const stageMultipliers = { high: 1.25, university: 1.5 };
export const goodChance = (save: Save) =>
  save.turnaroundTurns > 0 ? 2 / 3 : 1 / 2;

export function drawEventDeity(
  save: Save,
  random: () => number,
  good: readonly DeityId[] = goodDeities,
) {
  const id = pick(random() < goodChance(save) ? good : badDeities, random);
  return {
    save: { ...save, deity: { id, remainingTurns: deities[id].turns } },
    outcome: { kind: "deity" as const, id },
  };
}

type DrawnEvent = {
  save: Save;
  outcome: EventOutcome;
  cashLoss?: number;
  choice?: EventChoices;
};

export function drawEvent(initial: Save, random = Math.random): DrawnEvent {
  const deity = activeDeity(initial);
  const save = { ...initial, experience: initial.experience + 5 };
  const roll = random();
  if (roll < 0.15) return drawEventDeity(save, random);
  if (deity && roll < 0.23)
    return { save, outcome: { kind: "offering", id: deity.id } };

  return drawSchoolStory(initial, random, roll < (deity ? 0.29 : 0.21));
}

function drawSchoolStory(
  initial: Save,
  random: () => number,
  card: boolean,
  excluded?: Story,
): DrawnEvent {
  const save = { ...initial, experience: initial.experience + 5 };
  const deity = activeDeity(save);
  const kind =
    (excluded && deity?.id === "guard-lion") || random() < goodChance(save)
      ? "good"
      : "bad";
  const stage =
    save.stage === "high" || save.stage === "university"
      ? save.stage
      : "junior";
  const story = pick(
    schoolStories[stage][kind].filter(
      (candidate) => candidate.id !== excluded?.id,
    ),
    random,
  );
  if (card) {
    return {
      save: { ...save, cards: [...save.cards, story.id] },
      outcome: { kind: "card", story },
    };
  }
  if (kind === "bad" && deity?.id === "guard-lion") {
    return { save, outcome: { kind: "protected", story } };
  }
  const choice = choiceEvents[story.id];
  if (choice)
    return {
      save: initial,
      outcome: { kind, story, pending: true },
      choice,
    };
  const cash = story.reward === "cash";
  const target = cash ? "cash" : randomStat(random);
  const range =
    kind === "good"
      ? cash
        ? [300, 800]
        : [10, 20]
      : cash
        ? [200, 600]
        : [8, 15];
  const multiplier =
    save.stage === "high" || save.stage === "university"
      ? stageMultipliers[save.stage]
      : 1;
  let delta = Math.round(randomInt(range[0], range[1], random) * multiplier);
  if (save.stage === "university") {
    if (kind === "bad" && save.major === "medicine")
      delta = Math.ceil(delta * majorTuning.medicineLoss);
    if (kind === "good" && cash && save.major === "business")
      delta = Math.round(delta * majorTuning.businessCash);
  }
  const result = changeValue(save, target, kind === "good" ? delta : -delta);
  return {
    save: result.save,
    outcome: { kind, story, change: result.change },
    cashLoss: kind === "bad" && cash ? delta : undefined,
  };
}

export function drawEventChoices(save: Save, random = Math.random) {
  const first = drawEvent(save, random);
  const { outcome } = first;
  if (
    save.stage !== "university" ||
    save.major !== "law" ||
    (outcome.kind !== "good" && outcome.kind !== "bad")
  )
    return [first];
  return [first, drawSchoolStory(save, random, false, outcome.story)];
}

export function choiceAvailability(save: Save, choice: EventChoice) {
  if (
    "requiresBeast" in choice &&
    choice.requiresBeast &&
    !getParty(save.chenxi).length
  )
    return "沒有靈獸";
  if ("result" in choice && save.cash < -(choice.result.changes.cash ?? 0))
    return choice.allowPartialPayment ? undefined : "現金不足";
}

export function resolveChoiceEvent(
  before: Save,
  pending: EventChoices,
  choiceIndex: number,
) {
  const choice = pending[choiceIndex];
  if (!choice || choiceAvailability(before, choice)) return null;
  if ("original" in choice) return { save: before, original: true } as const;

  const result =
    "condition" in choice
      ? before.stats[choice.condition.stat] >= choice.condition.threshold
        ? choice.condition.success
        : choice.condition.failure
      : choice.result;
  let save = before;
  const changes: ValueChange[] = [];
  for (const [target, amount] of Object.entries(result.changes) as [
    ValueChange["target"],
    number,
  ][]) {
    const applied = changeValue(save, target, amount);
    save = applied.save;
    changes.push(applied.change);
  }
  if (result.doubleSalary)
    save = {
      ...save,
      chenxi: {
        ...save.chenxi,
        lifeEffects: { ...save.chenxi.lifeEffects, doubleSalary: true },
      },
    };
  return {
    save,
    changes,
    text: result.text,
    doubleSalary: result.doubleSalary,
    cashLoss: save.cash < before.cash ? -(result.changes.cash ?? 0) : undefined,
  };
}
