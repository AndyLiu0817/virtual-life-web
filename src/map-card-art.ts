import type { MapCardId } from "./data/map-cards";

const urls = import.meta.glob<string>(
  [
    "../art/map-cards/*.webp",
    "../art/map-cards/emblems/back.webp",
    "../art/map-cards/markers/*.webp",
    "../art/map-cards/fx/*.webp",
  ],
  { eager: true, query: "?url&no-inline", import: "default" },
);

export const mapCardArt = (id: MapCardId) =>
  urls[`../art/map-cards/${id}.webp`] ?? "";
export const mapCardFxArt = (name: string) =>
  urls[`../art/map-cards/fx/${name}.webp`];
export const mapCardBackArt = urls["../art/map-cards/emblems/back.webp"] ?? "";

if (typeof Image !== "undefined") {
  for (const [path, src] of Object.entries(urls)) {
    if (path.includes("/markers/") || path.includes("/fx/")) continue;
    const image = new Image();
    image.decoding = "async";
    image.src = src;
  }
}
