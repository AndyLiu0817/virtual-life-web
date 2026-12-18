import { beasts } from "./data/beasts";
import type { BattleHealth } from "./game/battle";
import art from "../art/battle-anim/process_info.json";
import bounds from "./battle-frame-bounds.json";

const urls = import.meta.glob<string>("../art/battle-anim/*.webp", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});

const { note: _note, format: _format, ...characters } = art;
const characterIds = new Map(
  Object.entries(characters).map(([id, { name }]) => [
    name,
    id as keyof typeof characters,
  ]),
);
characterIds.set("boy", "hero_boy");
characterIds.set("girl", "hero_girl");
const alphaBounds: Partial<
  Record<
    keyof typeof characters,
    { charge?: number; tallest?: number; left: number; right: number }
  >
> = bounds;

const poses = ["charge", "attack", "hit"] as const;
export type Pose = (typeof poses)[number];
export type Actor = "hero" | "ally" | "opponent";

export function actionFrames(name: string, source?: (pose: Pose) => string) {
  const id = characterIds.get(name);
  if (!id) return "";
  const sources = poses.map(
    (pose) => source?.(pose) ?? urls[`../art/battle-anim/${id}_${pose}.webp`],
  );
  if (sources.some((src) => !src)) return "";
  const {
    canvas: [width, height],
    baseline_y: baseline,
    frames,
  } = characters[id];
  // Calibrate once to the charge silhouette. Preserve the pose height differences.
  // Batch 2 bounds measure the alpha rows above the baseline in the approved WebPs.
  const alpha = alphaBounds[id];
  const reference = alpha?.charge ?? frames.charge.body_h;
  const headroom = alpha?.tallest
    ? `--frame-headroom-ratio:${reference / alpha.tallest};`
    : "";
  // Horizontal distances share the charge-height reference used for the canvas.
  const horizontal = alpha
    ? `--frame-left-ratio:${alpha.left / reference};--frame-right-ratio:${alpha.right / reference};`
    : "";
  return poses
    .map(
      (pose, index) =>
        `<img class="battle-frame" data-frame="${pose}" src="${sources[index]}" alt="" style="${headroom}${horizontal}--frame-height:calc(var(--frame-scale, 100%) * ${height / reference});--frame-aspect:${width / height};--frame-bottom:calc(var(--frame-scale, 100%) * ${(baseline - height) / reference})">`,
    )
    .join("");
}

export function enableActionFrames(dialog: HTMLElement) {
  for (const actor of dialog.querySelectorAll<HTMLElement>(".battle-actor")) {
    const frames = [
      ...actor.querySelectorAll<HTMLImageElement>(".battle-frame"),
    ];
    if (!frames.length) continue;
    const ready = () => {
      if (frames.every((frame) => frame.complete && frame.naturalWidth > 0)) {
        if (actor.classList.contains("battle-opponent")) {
          for (const name of [
            "--frame-headroom-ratio",
            "--frame-left-ratio",
            "--frame-right-ratio",
          ]) {
            actor.style.setProperty(
              name,
              frames[0].style.getPropertyValue(name),
            );
          }
        }
        actor.dataset.framesReady = "";
      }
    };
    for (const frame of frames) {
      if (!frame.complete)
        frame.addEventListener("load", ready, { once: true });
    }
    ready();
  }
}

export type Impact = { text: string; number: string; health?: BattleHealth };
type Attack = {
  actor: Actor;
  hits: Impact[];
  reflected?: Impact;
  skill?: string;
};
const beastSkills = new Set(
  Object.values(beasts).flatMap(({ basic, skill }) => [basic.name, skill.name]),
);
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
          : label.replace(/・共鳴 ×[\d.]+$/, "") === assist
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
          const skill = actor === "hero" ? undefined : label.split("・")[1];
          steps.push({
            actor,
            hits: [impact],
            ...(skill && beastSkills.has(skill) ? { skill } : {}),
          });
        }
      }
    } else if (health) {
      steps.push({ text, health });
    }
    previousLabel = match?.[1] ?? "";
  }
  return steps;
}
