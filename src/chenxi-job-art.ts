import { decodeImage } from "./image-decode";
import { floatJobs } from "./data/chenxi-job-motion";
import manifest from "../art/jobs/jobs-manifest.json";

type Gender = "boy" | "girl";
export type JobArtKind = "portrait" | "stand" | "pawn" | "pawn-back";
type PortraitSize = 128 | 256;

const urls = import.meta.glob<string>(
  [
    "../art/jobs/*/{boy,girl}-{portrait,stand,pawn,pawn-back}.webp",
    "../art/jobs/*/walk/*.webp",
  ],
  { eager: true, import: "default", query: "?url&no-inline" },
);
const fxUrls = import.meta.glob<string>(
  "../art/jobs/*/fx/{glow-ring,float-*}.webp",
  { eager: true, import: "default", query: "?url&no-inline" },
);
const universityPawns = import.meta.glob<string>(
  "./board-art/university/{boy,girl}-stand.webp",
  { eager: true, import: "default", query: "?url" },
);
const universityPortraits = import.meta.glob<string>(
  "../art/hud/avatar-{boy,girl}-uni-{128,256}.webp",
  { eager: true, import: "default", query: "?url" },
);
const jobIds = new Map(manifest.jobs.map(({ name, id }) => [name, id]));
const failedUrls = new Set<string>();
const pending = new Map<string, Promise<void>>();

export function jobArtId(jobName: string): string | undefined {
  return jobIds.get(jobName);
}

export function jobArt(
  jobName: string,
  gender: Gender,
  kind: JobArtKind,
  portraitSize: PortraitSize = 256,
): { url: string; fallback: boolean } {
  const url = urls[`../art/jobs/${jobArtId(jobName)}/${gender}-${kind}.webp`];
  if (url && !failedUrls.has(url)) return { url, fallback: false };
  if (kind === "pawn-back")
    return { ...jobArt(jobName, gender, "pawn"), fallback: true };
  // The board keeps the original university win and walk poses for this fallback.
  return {
    url:
      kind === "portrait"
        ? universityPortraits[
            `../art/hud/avatar-${gender}-uni-${portraitSize}.webp`
          ]
        : universityPawns[`./board-art/university/${gender}-stand.webp`],
    fallback: true,
  };
}

export async function preloadJobArt(
  jobName: string,
  gender: Gender,
  kind: JobArtKind,
) {
  const art = jobArt(jobName, gender, kind);
  if (art.fallback) return;
  if (!pending.has(art.url)) {
    const image = new Image();
    image.src = art.url;
    pending.set(
      art.url,
      image
        .decode()
        .catch(() => {
          failedUrls.add(art.url);
        })
        .finally(() => {
          pending.delete(art.url);
        }),
    );
  }
  await pending.get(art.url);
}

const walkDirections = ["front", "back"] as const;
export const isFloatJob = (job: string) => {
  const id = jobArtId(job);
  return id !== undefined && floatJobs.has(id);
};

export type JobWalkFrames = Record<(typeof walkDirections)[number], string[]>;

// 走路影格的畫布寬度換算成 192 高時的寬度（標準畫布 104×192 即為 104）。
export const walkFrameWidths = new Map<string, number>();

export function jobWalkFrames(
  job: string,
  gender: Gender,
): JobWalkFrames | undefined {
  const folder = `../art/jobs/${jobArtId(job)}/walk`;
  const frames = (direction: (typeof walkDirections)[number]) =>
    Array.from(
      { length: 8 },
      (_, index) => urls[`${folder}/${gender}-${direction}-${index + 1}.webp`],
    );
  const front = frames("front");
  const back = frames("back");
  return [...front, ...back].every(Boolean) ? { front, back } : undefined;
}

export const jobPawnBack = (job: string, gender: Gender) =>
  jobArt(job, gender, "pawn-back");

export function jobFx(job: string) {
  const folder = `../art/jobs/${jobArtId(job)}/fx/`;
  return Object.entries(fxUrls)
    .filter(([path]) => path.startsWith(folder))
    .map(([path, url]) => ({
      name: path.slice(folder.length, -".webp".length),
      url,
    }));
}

type JobMotion = {
  walk?: JobWalkFrames;
  back?: string;
  fx?: ReturnType<typeof jobFx>;
};

export async function preloadJobMotion(
  job: string,
  gender: Gender,
): Promise<JobMotion> {
  if (isFloatJob(job)) {
    const back = jobPawnBack(job, gender);
    const [backImage, ...layers] = await Promise.all([
      back.fallback ? undefined : decodeImage(back.url),
      ...jobFx(job).map(async (layer) =>
        (await decodeImage(layer.url)) ? layer : undefined,
      ),
    ] as const);
    return {
      back: backImage ? back.url : undefined,
      fx: layers.filter((layer) => layer !== undefined),
    };
  }
  const walk = jobWalkFrames(job, gender);
  if (walk) {
    const images = await Promise.all(
      [...walk.front, ...walk.back].map(decodeImage),
    );
    if (images.every(Boolean)) {
      [...walk.front, ...walk.back].forEach((href, index) => {
        const image = images[index];
        if (image?.naturalHeight)
          walkFrameWidths.set(
            href,
            (image.naturalWidth * 192) / image.naturalHeight,
          );
      });
      return { walk };
    }
  }
  return {};
}
