import { beastArtUrl, beastSprite } from "./battle-art";
import { chenxiPlusTuning } from "./data/chenxi-plus-tuning";
import { jobs } from "./data/chenxi-jobs";
import { beasts } from "./data/beasts";
import {
  jobArt,
  jobWalkFrames,
  preloadJobArt,
  preloadJobMotion,
} from "./chenxi-job-art";
import { decodeImage, isImageDecoded } from "./image-decode";

type Gender = "boy" | "girl";

let scheduled = false;
let running: Promise<void> | undefined;

function idle(task: () => void) {
  const timeout = chenxiPlusTuning.preload.idleTimeoutMs;
  if (typeof requestIdleCallback === "function")
    requestIdleCallback(() => task(), { timeout });
  else window.setTimeout(task, chenxiPlusTuning.preload.fallbackDelayMs);
}

export function jobPawnUrls(job: string, gender: Gender) {
  const urls = [
    jobArt(job, gender, "pawn").url,
    jobArt(job, gender, "pawn-back").url,
    jobArt(job, gender, "portrait").url,
  ];
  const walk = jobWalkFrames(job, gender);
  if (walk) urls.push(...walk.front, ...walk.back);
  return [...new Set(urls.filter(Boolean))];
}

export function jobPawnReady(job: string, gender: Gender) {
  return jobPawnUrls(job, gender).every((url) => isImageDecoded(url));
}

export async function ensureJobPawnReady(job: string, gender: Gender) {
  await Promise.all([
    preloadJobArt(job, gender, "pawn"),
    preloadJobArt(job, gender, "portrait"),
    preloadJobMotion(job, gender),
    ...jobPawnUrls(job, gender).map((url) => decodeImage(url)),
  ]);
}

function beastBattleUrls() {
  return Object.values(beasts).flatMap((beast) =>
    beast.names.flatMap((name) => {
      const sprite = beastSprite(name);
      return sprite ? [beastArtUrl(sprite)] : [];
    }),
  );
}

async function decodeBatch(urls: string[]) {
  const size = chenxiPlusTuning.preload.batchSize;
  for (let index = 0; index < urls.length; index += size) {
    await Promise.all(urls.slice(index, index + size).map(decodeImage));
    await new Promise<void>((resolve) => idle(resolve));
  }
}

export function chenxiIdlePreloadUrls(gender: Gender) {
  return [
    ...jobs.flatMap(({ name }) => jobPawnUrls(name, gender)),
    ...beastBattleUrls(),
  ];
}

export function scheduleChenxiIdlePreload(gender: Gender) {
  if (scheduled) return running;
  scheduled = true;
  document.documentElement.dataset.chenxiIdlePreload = "pending";
  running = new Promise<void>((resolve) => {
    idle(() => {
      void (async () => {
        try {
          await decodeBatch(chenxiIdlePreloadUrls(gender));
          const { preloadCommonSfx } = await import("./audio");
          await preloadCommonSfx();
          document.documentElement.dataset.chenxiIdlePreload = "done";
        } catch {
          document.documentElement.dataset.chenxiIdlePreload = "done";
        } finally {
          resolve();
        }
      })();
    });
  });
  return running;
}

export function resetChenxiIdlePreload() {
  scheduled = false;
  running = undefined;
  delete document.documentElement.dataset.chenxiIdlePreload;
}
