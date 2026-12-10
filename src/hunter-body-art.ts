import frames from "../art/boss/hunter/hunter_body_frames.json";
import { bossTuning } from "./data/boss-tuning";

const urls = import.meta.glob<string>("../art/boss/hunter/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

type HunterBodyPose = keyof typeof bossTuning.art.hunterBody;
const poses = Object.keys(bossTuning.art.hunterBody) as HunterBodyPose[];
const {
  canvas: [width, height],
  baseline_y: baseline,
} = frames.hunter_body;

const loading = new Map<HunterBodyPose, Promise<void>>();
const decoded = new Map<HunterBodyPose, HTMLImageElement>();

export function preloadHunterBody() {
  if (loading.size) return;
  for (const pose of poses) {
    const url = urls[`../${bossTuning.art.hunterBody[pose]}`];
    if (!url) continue;
    const img = new Image(width, height);
    img.alt = "";
    img.dataset.hunterBody = pose;
    img.style.setProperty("--hunter-canvas-height", String(height / width));
    img.style.setProperty("--hunter-baseline", String(baseline / width));
    img.src = url;
    loading.set(
      pose,
      img.decode().then(
        () => {
          decoded.set(pose, img);
        },
        () => {},
      ),
    );
  }
}

export function hunterBodyImage(pose: HunterBodyPose) {
  return decoded.get(pose)?.cloneNode() as HTMLImageElement | undefined;
}

export async function hunterBodyIdleReady() {
  await loading.get("idle");
}

export function hasHunterBodyPose(pose: HunterBodyPose) {
  return decoded.has(pose);
}

export function mountHunterBody(
  silhouette: Element,
  defeat: boolean,
  animate: boolean,
) {
  const showBody = (useActionFrames: boolean) => {
    if (!silhouette.isConnected) return true;
    const base =
      (defeat && hunterBodyImage("defeat")) || hunterBodyImage("idle");
    if (!base) return false;

    const poses = document.createElement("div");
    poses.className = "hunter-body-poses";
    poses.setAttribute("aria-hidden", "true");
    base.onerror = () => {
      const idle =
        base.dataset.hunterBody === "defeat" && hunterBodyImage("idle");
      if (idle) {
        idle.onerror = () => poses.replaceWith(silhouette);
        base.replaceWith(idle);
      } else poses.replaceWith(silhouette);
    };
    poses.append(base);
    if (useActionFrames) {
      for (const pose of ["charge", "attack", "hit"] as const) {
        const frame = hunterBodyImage(pose);
        if (!frame) continue;
        frame.classList.add("battle-frame");
        frame.dataset.frame = pose;
        frame.onerror = () => frame.remove();
        poses.append(frame);
      }
    }
    silhouette.replaceWith(poses);
    return true;
  };
  if (!showBody(animate))
    void hunterBodyIdleReady().then(() => showBody(false));
}
