import manifest from "../art/fx/evolution/evo_fx_manifest.json";
import type { Element } from "./data/beasts";

const assets = import.meta.glob<string>("../art/fx/evolution/*.png", {
  query: "?url&no-inline",
  import: "default",
});
const asset = (file: string) => assets[`../art/fx/evolution/${file}.png`]();
export const beastVariant = (element: Element) =>
  manifest.elementVariant[element === "傳說" ? "土" : element];

async function loadImage(file: string) {
  const url = await asset(file);
  const image = new Image();
  image.src = url;
  await image.decode();
  return url;
}

export const loadLevelSparkle = (element: Element) =>
  loadImage(`levelup_sparkle_sheet_${beastVariant(element)}`);

export async function loadEvolutionFx(element: Element) {
  const variant = beastVariant(element);
  const deadline = 1500;
  let timer: number | undefined;
  try {
    return await Promise.race([
      new Promise<null>((resolve) => {
        timer = window.setTimeout(() => resolve(null), deadline);
      }),
      Promise.all([
        loadImage(`evo_ring_${variant}`),
        loadImage(`evo_rays_${variant}`),
        loadImage(`evo_glow_${variant}`),
        loadImage(`evo_shockwave_${variant}`),
        loadImage("evo_flash_white"),
        loadImage(`evo_particles_${variant}`),
        loadImage(`evo_burst_sheet_${variant}`),
      ]).then(([ring, rays, glow, shockwave, flash, particles, burst]) => ({
        ring,
        rays,
        glow,
        shockwave,
        flash,
        particles,
        burst,
      })),
    ]);
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}
