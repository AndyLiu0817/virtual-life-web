import { actionFrames } from "./battle-animation";

const idByStage = new Map([
  ["閃稜", ["stage1_shanleng", "shanleng"]],
  ["雷環", ["stage2_leihuan", "leihuan"]],
  ["霆冕", ["stage3_tingmian", "tingmian"]],
]);

const urls = import.meta.glob<string>(
  ["../art/beasts/*_mohuan.png", "../art/battle-anim/*_mohuan_*.webp"],
  { eager: true, query: "?url", import: "default" },
);

export function shadowBeastSprite(stageName: string): string | undefined {
  const stage = idByStage.get(stageName);
  return stage && urls[`../art/beasts/spirit_beast_07_${stage[0]}_mohuan.png`];
}

export function shadowActionFrames(stageName: string) {
  const stage = idByStage.get(stageName);
  return stage
    ? actionFrames(
        stageName,
        (pose) =>
          urls[`../art/battle-anim/beast07_${stage[1]}_mohuan_${pose}.webp`],
      )
    : "";
}
