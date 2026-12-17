export type CgPair = { landscape: string; portrait?: string };

const portraitArt = import.meta.glob<string>(
  "../art/{cg_{confession_bg,exam_result,first_job},story/cg_{graduation_male,graduation_female,graduation_nograndpa_male,graduation_nograndpa_female,world_map}}_portrait.jpg",
  { eager: true, query: "?url&no-inline", import: "default" },
);

export const portraitCg = (name: string) =>
  portraitArt[`../art/${name}_portrait.jpg`];

export function storyCgOrientation() {
  return window.matchMedia("(orientation: portrait)");
}

export function cgPicture(pair: CgPair, className: string, alt = ""): string {
  const image = `<img class="${className}" src="${pair.landscape}" alt="${alt}">`;
  return pair.portrait
    ? `<picture><source media="(orientation: portrait)" srcset="${pair.portrait}">${image}</picture>`
    : image;
}
