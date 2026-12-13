import { beasts, beastRank } from "../data/beasts";
import { currentPartner } from "../data/love-partners";
import { chenxiStory } from "../data/chenxi-story";
import {
  clues,
  dreams,
  visit,
  type Branch,
  type Scene,
} from "../data/chenxi-story-script";
import { storyEnding } from "./main-story";
import type { Save } from "./saves";

export type ScriptVars = {
  name?: string;
  birthday?: Save["birthday"];
  partner?: string;
  partnerId?: string;
  job?: string;
  beast?: string;
  branches?: readonly Branch[];
  background?: string;
  backgroundPortrait?: string;
  awakened?: boolean;
  shadowTrueName?: string;
  subtitle?: string;
  illustration?: string;
  hunterHuman?: boolean;
  hunterCg?: { fallback?: string; portrait?: string };
};

export function fillScript(text: string, vars: ScriptVars) {
  const values: Record<string, string | undefined> = {
    主角: vars.name,
    主角姓: Array.from(vars.name ?? "")[0],
    主角生日: vars.birthday && `${vars.birthday.month}月${vars.birthday.day}日`,
    戀人: vars.partner,
    靈獸: vars.beast,
    影真名: vars.shadowTrueName,
  };
  return text.replace(/\{([^{}]+)\}/g, (_, key: string) => values[key] ?? "");
}

export function scriptVars(save: Save): ScriptVars {
  const ending = storyEnding({ ...save, stage: "graduated" });
  const { beast, job } = save.chenxi;
  const partnerId = save.spouse ?? save.partner ?? undefined;
  return {
    name: save.name,
    awakened: save.chenxi.story.awakened,
    beast: beast
      ? beasts[beast.species].names[beastRank(beast.level, beast.species)]
      : undefined,
    birthday: save.birthday,
    partner: currentPartner(partnerId ?? null)?.name,
    partnerId,
    job,
    branches: [
      ending === "true" || ending === "bittersweet" ? "hasKey" : "noKey",
      ending === "true" ? "has18th" : "no18th",
      save.gender === "boy" ? "male" : "female",
    ],
  };
}

export function expandScript(scene: Scene, vars: ScriptVars) {
  return scene.lines.flatMap((entry, index) => {
    const active =
      "branch" in entry
        ? vars.branches?.includes(entry.branch)
          ? entry.lines
          : []
        : [entry];
    return active.map(({ who, text }) => ({
      who: fillScript(who === "主角" ? "{主角}" : who, vars),
      text: fillScript(text, vars),
      ...(who === "主角" && { protagonist: true }),
      ...(who === "{戀人}" && { partner: true }),
      ...(who === "影" && {
        shadow: true,
        expression: scene.expressions?.[index],
      }),
    }));
  });
}

export function nextClue(save: Save) {
  const { clues: seen, story } = save.chenxi;
  if (seen >= chenxiStory.clues) return null;
  const vars = scriptVars(save);
  return {
    scenes: seen === 0 ? [clues[0], visit] : [clues[seen]],
    save: {
      ...save,
      chenxi: {
        ...save.chenxi,
        clues: seen + 1,
        story: {
          ...story,
          boxBrought:
            story.boxBrought ||
            (seen === 0 && !!vars.branches?.includes("noKey")),
        },
      },
    },
  };
}

export function storyLanding(save: Save) {
  const { story } = save.chenxi;
  const vars = scriptVars(save);
  if (story.awakened) {
    const clue = nextClue(save);
    return clue
      ? { ...clue, vars }
      : { notice: chenxiStory.noClue, save, scenes: [], vars };
  }
  if (story.dreamsSeen >= chenxiStory.dreams)
    return { notice: chenxiStory.noDream, save, scenes: [], vars };
  return {
    scenes: [dreams[story.dreamsSeen]],
    vars,
    save: {
      ...save,
      chenxi: {
        ...save.chenxi,
        story: { ...story, dreamsSeen: story.dreamsSeen + 1 },
      },
    },
  };
}
