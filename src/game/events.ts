import { majorTuning } from "../data/majors";
import highEvents from "../data/high-events.json";
import universityEvents from "../data/university-events.json";
import juniorEvents from "../data/junior-events.json";
import {
  activeDeity,
  badDeities,
  changeValue,
  deities,
  goodDeities,
  pick,
  randomInt,
  randomStat,
  type DeityId,
  type ValueChange,
} from "./deities";
import type { Save } from "./saves";

export interface Story {
  id: string;
  scene: string;
  npc: string;
  title: string;
  text: string;
  reward: "cash" | "stat";
}

const stories = {
  junior: juniorEvents,
  high: highEvents,
  university: universityEvents,
} as Record<"junior" | "high" | "university", Record<"good" | "bad", Story[]>>;

export type EventOutcome =
  | { kind: "deity" | "offering"; id: DeityId }
  | { kind: "card"; story: Story }
  | { kind: "protected"; story: Story }
  | { kind: "good" | "bad"; story: Story; change: ValueChange };

const stageMultipliers = { high: 1.25, university: 1.5 };
export const goodChance = (save: Save) =>
  save.turnaroundTurns > 0 ? 2 / 3 : 1 / 2;

export function drawEventDeity(save: Save, random: () => number) {
  const id = pick(
    random() < goodChance(save) ? goodDeities : badDeities,
    random,
  );
  return {
    save: { ...save, deity: { id, remainingTurns: deities[id].turns } },
    outcome: { kind: "deity" as const, id },
  };
}

type DrawnEvent = { save: Save; outcome: EventOutcome; cashLoss?: number };

export function drawEvent(initial: Save, random = Math.random): DrawnEvent {
  const deity = activeDeity(initial);
  const save = { ...initial, experience: initial.experience + 5 };
  const roll = random();
  if (roll < 0.15) return drawEventDeity(save, random);
  if (deity && roll < 0.23)
    return { save, outcome: { kind: "offering", id: deity.id } };

  return drawSchoolStory(save, random, roll < (deity ? 0.29 : 0.21));
}

function drawSchoolStory(
  save: Save,
  random: () => number,
  card: boolean,
  excluded?: Story,
): DrawnEvent {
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
    stories[stage][kind].filter((candidate) => candidate.id !== excluded?.id),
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
  return [
    first,
    drawSchoolStory(
      { ...save, experience: first.save.experience },
      random,
      false,
      outcome.story,
    ),
  ];
}
