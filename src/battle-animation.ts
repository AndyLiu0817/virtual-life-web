import type { BattleHealth } from "./game/battle";
import art from "../art/battle-anim/process_info.json";

const urls = import.meta.glob<string>("../art/battle-anim/*.webp", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});

const pilots = {
  boy: "hero_boy",
  girl: "hero_girl",
  爍芯: "beast01_shuoxin",
  溟珠: "beast02_mingzhu",
  青縷: "beast03_qinglv",
  閃稜: "beast07_shanleng",
} as const;

export type Pose = "charge" | "attack" | "hit";
export type Actor = "hero" | "ally" | "opponent";

export function actionFrames(name: string) {
  const id = pilots[name as keyof typeof pilots];
  if (!id) return "";
  const {
    canvas: [width, height],
    baseline_y: baseline,
    frames,
  } = art[id];
  // Calibrate once to the charge silhouette. Preserve the pose height differences.
  const reference = frames.charge.body_h;
  return (["charge", "attack", "hit"] as const)
    .map(
      (pose) =>
        `<img class="battle-frame" data-frame="${pose}" src="${urls[`../art/battle-anim/${id}_${pose}.webp`]}" alt="" style="--frame-height:${(100 * height) / reference}%;--frame-aspect:${width / height};--frame-bottom:${(-100 * (height - baseline)) / reference}%">`,
    )
    .join("");
}

export type Impact = { text: string; number: string; health?: BattleHealth };
type Attack = { actor: Actor; hits: Impact[]; reflected?: Impact };
type Recovery = { text: string; health: BattleHealth };

export function roundAnimation(
  log: string[],
  healthAt: (index: number) => BattleHealth | undefined,
  enemy: string,
  assist?: string,
) {
  const steps: (Attack | Recovery)[] = [];
  let previousLabel = "";
  for (const [index, text] of log.entries()) {
    const health = healthAt(index);
    const match = /^(.*?) (−\d+)(?:・.*)?$/.exec(text);
    const previous = steps.at(-1);
    const last = previous && "actor" in previous ? previous : undefined;
    if (text === "閃避成功") {
      steps.push({ actor: "opponent", hits: [] });
    } else if (match) {
      const [, label, number] = match;
      const impact = { text, number, health };
      if (label === "反彈" && last?.actor === "opponent") {
        last.reflected = impact;
      } else {
        const actor = label.startsWith(`${enemy}・`)
          ? "opponent"
          : label === assist
            ? "ally"
            : "hero";
        // Consecutive damage lines for a combo or special share a windup.
        // Card headers break the group, and every beast assist is its own attack.
        if (
          actor === "hero" &&
          last?.actor === actor &&
          label === previousLabel
        ) {
          last.hits.push(impact);
        } else {
          steps.push({ actor, hits: [impact] });
        }
      }
    } else if (health) {
      steps.push({ text, health });
    }
    previousLabel = match?.[1] ?? "";
  }
  return steps;
}
