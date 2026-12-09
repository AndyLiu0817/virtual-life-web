const npcPortraits = import.meta.glob<string>("./npc-art/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

const npcIdBySpeaker = new Map([
  ["蔡伯", "caibo"],
  ["老林", "laolin"],
  ["阿源伯", "ayuan"],
]);

export function npcPortrait(who: string | undefined): string | undefined {
  const id = npcIdBySpeaker.get(who ?? "");
  return id ? npcPortraits[`./npc-art/${id}.webp`] : undefined;
}

export function shopClerkPortrait(): string | undefined {
  return npcPortraits["./npc-art/shop-clerk.webp"];
}
