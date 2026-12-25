import {
  deities,
  goodDeities,
  type DeityId,
  type ValueChange,
} from "./game/deities";
import type { EventOutcome, Story } from "./game/events";
import { STAT_LABELS } from "./game/opening";
import type { Save } from "./game/saves";

const eventIllustrations = import.meta.glob<string>("../art/events/*/*.webp", {
  import: "default",
  query: "?url",
});

const scenes = import.meta.glob<string>("../art/event_*_final.jpg", {
  eager: true,
  import: "default",
  query: "?url",
});

// Individual alpha-matted portraits from art/npc_final.jpg.
const npcPortraits = import.meta.glob<string>("./event-art/npc/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});

const npcByRole: Record<string, string> = {
  librarian: "teacher",
  vendor: "clerk",
};

const deitySprites = import.meta.glob<string>("../art/deities/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});

function deityPortrait(id: DeityId) {
  return `<img class="event-portrait" src="${deitySprites[`../art/deities/${id}.webp`]}" alt="">`;
}

export function changeText({ target, amount }: ValueChange) {
  const value = `${amount < 0 ? "−" : amount > 0 ? "＋" : ""}${Math.abs(amount).toLocaleString("zh-TW")}`;
  return target === "cash"
    ? `現金 ${value} 元`
    : `${STAT_LABELS[target]} ${value}`;
}

export function sceneArt(scene: string, role?: string) {
  const background = scenes[`../art/event_${scene}_final.jpg`];
  const npc =
    role && npcPortraits[`./event-art/npc/${npcByRole[role] ?? role}.webp`];
  return `<img class="event-background" src="${background}" alt="">${npc ? `<img class="event-npc" src="${npc}" alt="">` : ""}`;
}

export interface StoryPresentation {
  tone: string;
  art: string;
  fallbackArt?: string;
  title: string;
  text: string;
}

export function schoolCardArt(id: string, gender: Save["gender"]) {
  const stage = id.split("-")[0];
  const suffix = gender === "boy" ? "m" : "f";
  return eventIllustrations[
    `../art/events/${stage}/${id}_${suffix}.webp`
  ]?.().catch(() => undefined);
}

export async function storyPresentation(
  story: Story,
  gender: Save["gender"],
): Promise<StoryPresentation> {
  const illustration = await schoolCardArt(story.id, gender);
  const tone = illustration ? "illustrated" : "scene";
  const art = illustration
    ? `<img class="event-illustration" src="${illustration}" alt="">`
    : sceneArt(story.scene, story.npc);
  return {
    tone,
    art,
    fallbackArt: illustration ? sceneArt(story.scene, story.npc) : undefined,
    title: story.title,
    text: story.text,
  };
}

export function bindStoryArtFallback(stage: HTMLElement, fallbackArt?: string) {
  if (!fallbackArt) return;
  const image = stage.querySelector<HTMLImageElement>(".event-illustration");
  if (!image) return;
  const fallback = () => {
    if (!stage.contains(image)) return;
    stage.dataset.tone = "scene";
    stage.innerHTML = fallbackArt;
  };
  image.addEventListener("error", fallback, { once: true });
  if (image.complete && !image.naturalWidth) fallback();
}

export async function eventPresentation(
  outcome: EventOutcome,
  gender: Save["gender"],
  experience = 5,
) {
  const experienceText = `人生經驗 ＋${experience}`;
  if ("id" in outcome) {
    const deity = deities[outcome.id];
    return {
      tone: goodDeities.some((id) => id === outcome.id) ? "blessing" : "hex",
      art: deityPortrait(outcome.id),
      label: outcome.kind === "deity" ? "神祇登場" : "還願",
      title: deity.name,
      text:
        outcome.kind === "deity"
          ? `將附身 ${deity.turns} 回合。${deity.detail}`
          : `花費 ${deity.price.toLocaleString("zh-TW")} 元，送走${deity.name}。`,
      result: experienceText,
    };
  }

  const story = outcome.story;
  const presentation = await storyPresentation(story, gender);
  if (outcome.kind === "protected") {
    return {
      ...presentation,
      label: "護心獅",
      title: "無事發生",
      text: "護心獅打了個哈欠，順手把今天的小倒楣吹走了。",
      result: experienceText,
    };
  }
  if (outcome.kind === "card") {
    return {
      ...presentation,
      label: "收集卡",
      title: story.title,
      text: story.text,
      result: `已放入卡片欄 ・ ${experienceText}`,
    };
  }
  return {
    ...presentation,
    label: outcome.kind === "good" ? "好事" : "壞事",
    title: story.title,
    text: "changes" in outcome ? outcome.text : story.text,
    result: [
      ...("changes" in outcome
        ? outcome.changes.map(changeText)
        : "change" in outcome
          ? [changeText(outcome.change)]
          : []),
      experienceText,
    ].join(" ・ "),
  };
}
