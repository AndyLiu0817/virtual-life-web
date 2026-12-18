import type { expandScript, ScriptVars } from "../game/chenxi-story";
import { npcPortrait } from "./npc-art";
import { protagonistPortrait } from "./story-cast";

const marketGuests = ["攤販", "黑幫手下甲", "黑幫手下乙"];
type ScriptLine = ReturnType<typeof expandScript>[number];

export function createNightMarketCast(sceneId: string, vars: ScriptVars) {
  if (sceneId !== "awaken-market" && sceneId !== "awaken-beast") return;

  const stage = document.createElement("div");
  stage.className = "chenxi-script-market-cast";
  stage.setAttribute("aria-hidden", "true");

  const guests = document.createElement("div");
  guests.className = "chenxi-script-market-guests";
  const hero = portrait(protagonistPortrait(vars).url);
  hero.classList.add("chenxi-script-market-hero");
  stage.append(guests, hero);

  const onStage = new Map<string, HTMLImageElement>();
  function enter(name: string) {
    if (onStage.has(name)) return;
    const url = npcPortrait(name);
    if (!url) return;
    const image = portrait(url);
    onStage.set(name, image);
    guests.append(image);
  }

  // The beast picker separates two scenes in the same confrontation.
  if (sceneId === "awaken-beast") marketGuests.forEach(enter);

  function show(line: ScriptLine) {
    const narration = line.who === "旁白";
    if (!line.protagonist && marketGuests.includes(line.who)) enter(line.who);
    if (narration && line.text.startsWith("人群後面走出一個老頭。"))
      enter("蔡伯");
    if (narration && line.text.startsWith("你跟著他走，")) {
      for (const name of marketGuests) {
        onStage.get(name)?.remove();
        onStage.delete(name);
      }
    }
    hero.toggleAttribute("data-dimmed", !narration && !line.protagonist);
    for (const [name, image] of onStage)
      image.toggleAttribute(
        "data-dimmed",
        !narration && (line.protagonist || name !== line.who),
      );
  }

  return { stage, show };
}

function portrait(url: string) {
  const image = new Image();
  image.className = "chenxi-script-market-portrait";
  image.alt = "";
  image.onerror = () => image.remove();
  image.src = url;
  return image;
}
