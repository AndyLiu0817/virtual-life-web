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
  branches?: readonly Branch[];
  background?: string;
};

export function fillScript(text: string, vars: ScriptVars) {
  const values: Record<string, string | undefined> = {
    主角: vars.name,
    主角姓: Array.from(vars.name ?? "")[0],
    主角生日: vars.birthday && `${vars.birthday.month}月${vars.birthday.day}日`,
    戀人: vars.partner,
  };
  return text.replace(/\{([^{}]+)\}/g, (_, key: string) => values[key] ?? "");
}

export function scriptVars(save: Save): ScriptVars {
  const ending = storyEnding({ ...save, stage: "graduated" });
  return {
    name: save.name,
    birthday: save.birthday,
    partner: currentPartner(save.spouse ?? save.partner)?.name,
    branches: [
      ending === "true" || ending === "bittersweet" ? "hasKey" : "noKey",
      ending === "true" ? "has18th" : "no18th",
      save.gender === "boy" ? "male" : "female",
    ],
  };
}

export function expandScript(scene: Scene, vars: ScriptVars) {
  return scene.lines
    .flatMap((entry) =>
      "branch" in entry
        ? vars.branches?.includes(entry.branch)
          ? entry.lines
          : []
        : [entry],
    )
    .map(({ who, text }) => ({
      who: fillScript(who === "主角" ? "{主角}" : who, vars),
      text: fillScript(text, vars),
    }));
}

export function storyLanding(save: Save) {
  const { clues: seen, story } = save.chenxi;
  const vars = scriptVars(save);
  if (story.awakened || save.turn >= chenxiStory.awakenTurn) {
    if (seen >= chenxiStory.clues)
      return { notice: chenxiStory.noClue, save, scenes: [], vars };
    return {
      scenes: seen === 0 ? [clues[0], visit] : [clues[seen]],
      vars,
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
