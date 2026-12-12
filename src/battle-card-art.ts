import type { CardId } from "./data/battle-cards";
import type { Element } from "./data/beasts";

const urls = import.meta.glob<string>(
  ["../art/battle/cards/*.webp", "../art/battle/elements/*.webp"],
  { eager: true, query: "?url&no-inline", import: "default" },
);

const elementFiles: Record<Exclude<Element, "傳說">, string> = {
  火: "fire",
  水: "water",
  木: "wood",
  土: "earth",
  雷: "thunder",
};

export function cardArt(id: CardId): string {
  return urls[`../art/battle/cards/${id}.webp`] ?? "";
}

export function elementIcon(element: Element): string {
  return element === "傳說"
    ? ""
    : (urls[`../art/battle/elements/${elementFiles[element]}.webp`] ?? "");
}

// Start fetching at app load so new hand and reward markup can reuse the images.
if (typeof Image !== "undefined") {
  for (const src of Object.values(urls)) {
    const image = new Image();
    image.decoding = "async";
    image.src = src;
  }
}
