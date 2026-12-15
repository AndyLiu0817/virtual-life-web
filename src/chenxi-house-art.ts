import { decodeImage } from "./image-decode";

const urls = import.meta.glob<string>(
  ["../art/chenxi-houses/*.webp", "../art/chenxi-tiles/blank-*.webp"],
  { eager: true, query: "?url&no-inline", import: "default" },
);
const heightRatios = [0.62, 0.76, 0.9];

export function houseArt(owner: "mine" | "rival" | "none", level: number) {
  const heightRatio = heightRatios[level - 1];
  const house = urls[`../art/chenxi-houses/${owner}-lv${level}.webp`];
  const ground = urls[`../art/chenxi-tiles/blank-${owner}-lv${level}.webp`];
  if (house && ground && heightRatio) return { house, ground, heightRatio };
}

export function preloadHouses() {
  return Promise.all(Object.values(urls).map(decodeImage));
}
