import { decodeImage } from "./image-decode";

const urls = import.meta.glob<string>(
  ["../art/chenxi-houses/*.webp", "../art/chenxi-tiles/blank-*.webp"],
  { eager: true, query: "?url&no-inline", import: "default" },
);
const heightRatios = [0.62, 0.76, 0.9];
// Normalized ground contact points measured on the building, excluding flags
// and shadows. frontY is the front edge of the footprint for pawn occlusion.
const footprints = {
  mine: [
    { x: 0.41, y: 0.89, frontY: 0.955 },
    { x: 0.43, y: 0.953, frontY: 0.991 },
    { x: 0.5, y: 0.944, frontY: 0.965 },
  ],
  rival: [
    { x: 0.39, y: 0.83, frontY: 0.915 },
    { x: 0.46, y: 0.925, frontY: 0.949 },
    { x: 0.5, y: 0.966, frontY: 0.993 },
  ],
};

export function houseArt(owner: "mine" | "rival" | "none", level: number) {
  if (owner === "none") return;
  const heightRatio = heightRatios[level - 1];
  const footprint = footprints[owner][level - 1];
  const house = urls[`../art/chenxi-houses/${owner}-lv${level}.webp`];
  const ground = urls[`../art/chenxi-tiles/blank-${owner}-lv${level}.webp`];
  if (house && ground && heightRatio && footprint)
    return { house, ground, heightRatio, footprint };
}

export function preloadHouses() {
  return Promise.all(Object.values(urls).map(decodeImage));
}
