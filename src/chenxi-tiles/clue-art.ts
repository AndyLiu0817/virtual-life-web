import type { Save } from "../game/saves";
import { storyCgOrientation } from "../portrait-art";
import { preloadHunterImage } from "./hunter-art";

const cgs: Partial<Record<string, string>> = import.meta.glob<string>(
  "../../art/story/cg_{father_clue*,dream*}_{male,female}_{1280,portrait}.jpg",
  { eager: true, query: "?url&no-inline", import: "default" },
);

const clueScenes = {
  clue1: "father_clue1",
  clue2: "father_clue2",
  clue3: "father_clue3",
};
const dreamScenes = {
  dream1: "dream1",
  dream2: "dream2",
  dream3: "dream3",
};
const storyScenes: Readonly<Record<string, string>> = {
  ...clueScenes,
  ...dreamScenes,
};
type CgGender = "male" | "female";

export function storyCgVariants(sceneId: string, gender: CgGender) {
  if (!Object.hasOwn(storyScenes, sceneId)) return undefined;
  const prefix = `../../art/story/cg_${storyScenes[sceneId]}_${gender}_`;
  const landscape = cgs[`${prefix}1280.jpg`];
  if (!landscape) return undefined;
  return {
    landscape,
    portrait: cgs[`${prefix}portrait.jpg`],
  };
}

export { storyCgOrientation } from "../portrait-art";

export function fatherClueCg(sceneId: string, gender: CgGender) {
  if (Object.hasOwn(clueScenes, sceneId))
    return storyCgVariants(sceneId, gender)?.landscape;
}

export function preloadStoryCgs(gender: Save["gender"]) {
  const variant = gender === "boy" ? "male" : "female";
  const portrait = storyCgOrientation().matches;
  for (const sceneId of Object.keys(storyScenes)) {
    const urls = storyCgVariants(sceneId, variant);
    const url = (portrait && urls?.portrait) || urls?.landscape;
    if (url) preloadHunterImage(url);
  }
}
