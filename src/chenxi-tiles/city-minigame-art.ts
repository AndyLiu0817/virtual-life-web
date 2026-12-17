import type { NewCityMinigameId } from "../data/chenxi-city-minigames";

const assets = import.meta.glob<string>(
  "../../art/minigames/chenxi/*/*.{jpg,webp}",
  { eager: true, import: "default", query: "?url" },
);

function art(id: NewCityMinigameId, file: string) {
  const url = assets[`../../art/minigames/chenxi/${id}/${file}`];
  if (!url) throw new Error(`Missing city minigame art: ${id}/${file}`);
  return url;
}

const documentSprites = [
  "folder_blue",
  "folder_red",
  "folder_green",
  "folder_yellow",
  "doc_lined",
  "doc_clip",
  "doc_blank",
];

export function spriteUrl(id: NewCityMinigameId, number: number) {
  const index = String(number).padStart(2, "0");
  const suffix = id === "docs" ? `_${documentSprites[number - 1]}` : "";
  return art(id, `sprite_${index}${suffix}.webp`);
}

export function cityGameBackground(id: NewCityMinigameId) {
  return `<picture class="city-mg-backdrop">
    <source media="(orientation: portrait)" srcset="${art(id, "bg_portrait.jpg")}">
    <img src="${art(id, "bg_landscape.jpg")}" alt="">
  </picture>`;
}
