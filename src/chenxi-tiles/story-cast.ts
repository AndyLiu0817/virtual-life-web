import grandpa from "../../art/story/grandpa_uni.webp?url";
import { jobArt } from "../chenxi-job-art";
import { currentPartner } from "../data/love-partners";
import type { expandScript, ScriptVars } from "../game/chenxi-story";
import { loveCutout } from "../love-art";
import { hunterExpression, hunterPortrait } from "./hunter-art";
import { npcPortrait } from "./npc-art";
import { shadowExpression, shadowPortrait } from "./shadow-art";

export type StoryPortrait = {
  url: string;
  side: "left" | "right";
  kind: "cutout" | "partner" | "hunter" | "fullbody";
};
type ScriptLine = ReturnType<typeof expandScript>[number];

export function hidesStoryCast(sceneId: string, cg: string | undefined) {
  return cg === "true" || sceneId === "wedding";
}

export function storyPortrait(
  line: ScriptLine,
  vars: ScriptVars,
  onStage: StoryPortrait | undefined,
): StoryPortrait {
  const gender = vars.branches?.includes("female") ? "girl" : "boy";
  if (line.partner) {
    const id = currentPartner(vars.partnerId ?? null)?.id;
    return {
      url:
        (id && loveCutout(id)) ??
        loveCutout(gender === "boy" ? "hero-girl" : "hero-boy"),
      side: "left",
      kind: id ? "partner" : "cutout",
    };
  }
  if (!line.protagonist) {
    if (line.who === "追獵者") {
      const url = hunterPortrait(hunterExpression(line.text));
      if (url) return { url, kind: "hunter", side: "left" };
    }
    if (
      line.who === "阿公" ||
      (line.who === "旁白" && line.text.includes("阿公"))
    )
      return { url: grandpa, side: "left", kind: "fullbody" };
    const url = line.shadow
      ? shadowPortrait(shadowExpression(vars.awakened, line.expression))
      : npcPortrait(line.who);
    if (url) return { url, side: "left", kind: "fullbody" };
    if (onStage) return onStage;
  }
  return protagonistPortrait(vars);
}

export function protagonistPortrait(vars: ScriptVars): StoryPortrait {
  const gender = vars.branches?.includes("female") ? "girl" : "boy";
  const art = jobArt(vars.job ?? "", gender, "stand");
  return {
    url: art.fallback ? loveCutout(`hero-${gender}`) : art.url,
    side: "right",
    kind: "cutout",
  };
}
