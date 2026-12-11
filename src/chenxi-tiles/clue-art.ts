import type { Save } from "../game/saves";
import { preloadHunterImage } from "./hunter-art";

const cgs = import.meta.glob<string>(
  "../../art/story/cg_father_clue{1,2,3}_{male,female}_1280.jpg",
  { eager: true, query: "?url&no-inline", import: "default" },
);

const clueScenes = ["clue1", "clue2", "clue3"] as const;

export function fatherClueCg(
  sceneId: string,
  gender: "male" | "female",
): string | undefined {
  if (!clueScenes.some((id) => id === sceneId)) return undefined;
  return cgs[`../../art/story/cg_father_${sceneId}_${gender}_1280.jpg`];
}

export function preloadFatherClueCgs(gender: Save["gender"]) {
  const variant = gender === "boy" ? "male" : "female";
  for (const sceneId of clueScenes) {
    const url = fatherClueCg(sceneId, variant);
    if (url) preloadHunterImage(url);
  }
}
