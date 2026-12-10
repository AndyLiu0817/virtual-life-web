const urls = import.meta.glob<string>(
  [
    "../art/battle/arena_city_*.png",
    "../art/event_*_final.jpg",
    "../art/beasts/*.png",
    "../art/battle-anim/*.webp",
  ],
  { eager: true, query: "?url&no-inline", import: "default" },
);

export const bossArt = (path: string) => urls[`../${path}`];
