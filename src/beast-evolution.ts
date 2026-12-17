import { beastLabel } from "./game/beast-party";
import { playEffect } from "./audio";
import { beastSprite, spriteMarkup, spriteSizing } from "./battle-art";
import { beastVariant, loadEvolutionFx, loadLevelSparkle } from "./beast-fx";
import { cityDialog } from "./chenxi-tiles/dialog";
import { beastStatKeys, beastStatLabels } from "./data/beast-growth";
import {
  beastStats,
  elementColors,
  isBeastId,
  type BeastId,
} from "./data/beasts";
import type { BeastLevelUp } from "./game/beast-growth";
import { equippedBeastStats } from "./game/chenxi-gear";
import type { Save } from "./game/saves";
import "./beast-growth.css";

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const through = (t: number, from: number, to: number) =>
  clamp((t - from) / (to - from));
const smooth = (value: number) => value * value * (3 - 2 * value);
const fade = (element: HTMLElement, opacity: number) => {
  element.style.opacity = String(opacity);
};
const sheetPosition = (frame: number, columns: number) =>
  `${((frame % columns) * 100) / (columns - 1)}% ${frame < columns ? 0 : 100}%`;

function form(name: string, kind: "old" | "new") {
  const sprite = beastSprite(name)!;
  const markup = spriteMarkup(sprite, "ally");
  return `<div class="evo-form evo-${kind}" ${spriteSizing(sprite)}>
    <div class="evo-body">${markup}<div aria-hidden="true" class="evo-white">${markup}</div></div>
  </div>`;
}

function particlesMarkup(count: number) {
  return Array.from({ length: count }, () => "<i></i>").join("");
}

function animateEffects(dialog: HTMLDialogElement) {
  const part = (className: string) =>
    dialog.querySelector<HTMLElement>(`.${className}`)!;
  const oldWhite = part("evo-old").querySelector<HTMLElement>(".evo-white")!;
  const newWhite = part("evo-new").querySelector<HTMLElement>(".evo-white")!;
  const oldBody = part("evo-old").querySelector<HTMLElement>(".evo-body")!;
  const newBody = part("evo-new").querySelector<HTMLElement>(".evo-body")!;
  const ring = part("evo-ring");
  const glow = part("evo-glow");
  const rays = part("evo-rays");
  const flash = part("evo-flash");
  const overlay = part("evo-overlay");
  const burst = part("evo-burst");
  const waves = [part("evo-wave-a"), part("evo-wave-b")];
  const particles = Array.from(
    dialog.querySelectorAll<HTMLElement>(".evo-particles i"),
  );
  particles.forEach((particle, index) => {
    particle.style.backgroundPosition = sheetPosition(index % 7, 4);
    particle.style.width = `${16 + ((index * 7) % 22)}px`;
  });
  return (t: number) => {
    const tremor = through(t, 1000, 1300);
    const ringIn = through(t, 150, 650);
    const ringScale =
      0.62 + 0.38 * smooth(ringIn) + 0.1 * Math.sin((tremor * Math.PI) / 2);
    fade(ring, ringIn * (1 - through(t, 1350, 2150)));
    ring.style.transform = `rotate(${0.018 * t + 0.000029 * Math.min(t, 1500) ** 2}deg) scale(${ringScale})`;
    const lightOut = 1 - through(t, 1420, 2120);
    fade(glow, 0.85 * ringIn * lightOut);
    fade(rays, through(t, 750, 1300) * lightOut);
    rays.style.transform = `rotate(${t * 0.028}deg)`;
    fade(oldWhite, smooth(through(t, 150, 1300)) ** 1.4);
    const shaking = Math.sin(t * 0.14) * 3 * tremor;
    const breathing = 1 - 0.025 * (1 - Math.cos(t * 0.004 + t * t * 0.000004));
    oldBody.style.transform = `translateX(${shaking}px) scale(${breathing * (1 - tremor) + 1.06 * tremor})`;
    fade(newWhite, 1 - smooth(through(t, 1420, 1880)));
    const rebound = 1 - (1 - through(t, 1420, 1700)) ** 3;
    newBody.style.transform = `scale(${0.86 + 0.22 * rebound - 0.08 * smooth(through(t, 1700, 2050))})`;
    const flashIn = through(t, 1280, 1350);
    const flashOut = 1 - through(t, 1400, 1900);
    fade(
      overlay,
      0.45 * (0.9 * flashIn + 0.1 * through(t, 1350, 1400)) * flashOut,
    );
    fade(flash, 0.6 * flashIn * (1 - through(t, 1350, 1580)));
    flash.style.transform = `scale(${0.12 + 1.68 * flashIn})`;
    const frame = Math.floor((8 * (t - 1350)) / 520);
    const showBurst = t >= 1350 && frame < 8;
    burst.hidden = !showBurst;
    if (showBurst) burst.style.backgroundPosition = sheetPosition(frame, 4);
    waves.forEach((wave, index) => {
      const start = 1350 + 80 * index;
      const progress = through(t, start, start + 600);
      const width = index === 0 ? 300 + 1650 * progress : 200 + 1100 * progress;
      wave.style.transform = `scale(${width / 300})`;
      fade(wave, t >= start ? (1 - progress) * (index ? 0.5 : 0.92) : 0);
    });
    particles.forEach((particle, index) => {
      const angle = index * 2.399963;
      const floating = index >= 26;
      const start = floating ? 1550 + (index % 9) * 32 : 150 + index * 24;
      const end = floating ? 3050 - (index % 5) * 55 : 1000 + index * 12;
      const progress = through(t, start, end);
      const radius = floating
        ? 28 + (index % 6) * 21
        : 100 + (1 - progress) * (167 + (index % 6) * 43);
      const spin = angle + (floating ? 0 : 3.6 * progress);
      const x =
        Math.cos(spin) * radius + (floating ? Math.sin(progress * 8) * 14 : 0);
      const y = Math.sin(spin) * radius - (floating ? 105 * progress : 0);
      particle.style.transform = `translate(${x}px, ${y}px)`;
      fade(
        particle,
        Math.min(progress * 7, (1 - progress) * (floating ? 4 : 2.4), 1),
      );
    });
  };
}

async function showEvolution(
  app: HTMLElement,
  save: Save,
  beast: { id: string; species: BeastId },
  evolution: BeastLevelUp["evolutions"][number],
  fromLevel: number,
  toLevel: number,
) {
  const { from, to, rank } = evolution;
  const before = equippedBeastStats(save, { ...beast, level: fromLevel });
  const after = equippedBeastStats(save, { ...beast, level: toLevel });
  const assets = matchMedia("(prefers-reduced-motion: reduce)").matches
    ? null
    : await loadEvolutionFx(after.element);
  const { dialog, closed, open } = cityDialog(
    app,
    "靈獸進化",
    "beast-evolution",
  );
  dialog.dataset.mode = assets ? "full" : "fade";
  dialog.dataset.variant = beastVariant(after.element);
  dialog.style.setProperty("--element", elementColors[after.element]);
  const resultRows = beastStatKeys
    .map((key) => {
      const increase = after[key] - before[key];
      return `<div><dt>${beastStatLabels[key]}</dt><dd class="${increase > 0 ? "evo-gain" : ""}">${before[key]} → ${after[key]}${increase >= 3 ? " ▲" : ""}</dd></div>`;
    })
    .join("");
  const fxImage = (className: string, url: string) =>
    `<img class="evo-layer ${className}" src="${url}" alt="">`;
  const topFx = assets
    ? `
    <div class="evo-particles" style="--sheet:url('${assets.particles}')">${particlesMarkup(44)}</div>
    ${fxImage("evo-wave evo-wave-a", assets.shockwave)}
    ${fxImage("evo-wave evo-wave-b", assets.shockwave)}
    <div class="evo-layer evo-burst" style="background-image:url('${assets.burst}')" hidden></div>
    ${fxImage("evo-flash", assets.flash)}
    <div class="evo-overlay"></div>`
    : "";
  dialog.innerHTML = `
    <div class="evo-backdrop"></div>
    <div class="evo-stage">
      ${assets ? fxImage("evo-glow", assets.glow) + fxImage("evo-rays", assets.rays) + fxImage("evo-ring", assets.ring) : ""}
      ${form(from, "old")}${form(to, "new")}
      ${topFx}
    </div>
    <p class="evo-charge">${from} 的身體發出光芒……</p>
    <div class="evo-summary">
      <div class="evo-announcement"><h2>${to}</h2><p>${from} 進化成 ${to}！</p></div>
      <section class="evo-result" aria-label="進化結果" hidden>
        <dl>${resultRows}<div class="evo-skill"><dt>${after.skill.name}・屬性技威力</dt><dd class="evo-gain">${after.skill.powers[rank - 1].toFixed(1)}× → ${after.skill.powers[rank].toFixed(1)}×</dd></div></dl>
      </section>
      <footer class="evo-controls">
        <button type="button" data-evo-skip autofocus>略過</button>
        <button type="button" data-evo-confirm hidden>確定</button>
      </footer>
    </div>`;
  const oldForm = dialog.querySelector<HTMLElement>(".evo-old")!;
  const newForm = dialog.querySelector<HTMLElement>(".evo-new")!;
  const charge = dialog.querySelector<HTMLElement>(".evo-charge")!;
  const announcement = dialog.querySelector<HTMLElement>(".evo-announcement")!;
  const title = announcement.querySelector("h2")!;
  const caption = announcement.querySelector("p")!;
  const result = dialog.querySelector<HTMLElement>(".evo-result")!;
  const skip = dialog.querySelector<HTMLButtonElement>("[data-evo-skip]")!;
  const confirm =
    dialog.querySelector<HTMLButtonElement>("[data-evo-confirm]")!;
  const effects = assets ? animateEffects(dialog) : null;
  const backdrop = dialog.querySelector<HTMLElement>(".evo-backdrop")!;
  let frame: number;
  let finished = false;

  function finish() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(frame);
    dialog.dataset.phase = "result";
    newForm.hidden = false;
    oldForm.hidden = true;
    fade(newForm, 1);
    fade(backdrop, 1);
    effects?.(3050);
    fade(title, 1);
    fade(caption, 1);
    fade(result, 1);
    result.hidden = false;
    charge.hidden = true;
    skip.hidden = true;
    confirm.hidden = false;
    confirm.focus({ preventScroll: true });
  }

  function draw(t: number) {
    const crossfade = through(t, 50, 400);
    const evolved = t >= 1350;
    dialog.dataset.phase = (effects ? evolved : crossfade >= 0.5)
      ? "evolved"
      : "charging";
    if (effects) {
      oldForm.hidden = evolved;
      newForm.hidden = !evolved;
      effects(t);
    } else {
      fade(oldForm, 1 - crossfade);
      fade(newForm, crossfade);
    }
    fade(backdrop, through(t, 0, 350));
    fade(charge, through(t, 50, 350) * (1 - through(t, 1280, 1450)));
    fade(title, effects ? through(t, 1900, 2200) : crossfade);
    fade(caption, effects ? through(t, 2150, 2450) : crossfade);
    const resultFade = effects ? through(t, 2550, 2950) : crossfade;
    result.hidden = resultFade === 0;
    fade(result, resultFade);
    if (effects && t >= 2850 && confirm.hidden) {
      skip.hidden = true;
      confirm.hidden = false;
      confirm.focus({ preventScroll: true });
    }
  }

  skip.onclick = finish;
  function close() {
    cancelAnimationFrame(frame);
    dialog.close();
  }
  confirm.onclick = close;
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    if (confirm.hidden) finish();
    else close();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.repeat && (event.key === "Enter" || event.key === " "))
      event.preventDefault();
  });
  dialog.style.setProperty(
    "--old-scale",
    String(beastSprite(from)!.heightScale),
  );
  dialog.style.setProperty("--new-scale", String(beastSprite(to)!.heightScale));
  draw(0);
  open();
  playEffect("beast_evolve");
  const start = performance.now();
  function tick(now: number) {
    const elapsed = now - start;
    if (elapsed >= (effects ? 3050 : 400)) {
      finish();
      return;
    }
    draw(elapsed);
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  await closed;
  cancelAnimationFrame(frame);
}

export async function showBeastGrowth(
  app: HTMLElement,
  save: Save,
  growth: BeastLevelUp,
  source: "battle" | "start" | "lot" | "debug" | "event",
) {
  const { beast, fromLevel, toLevel, evolutions } = growth;
  if (fromLevel === toLevel || !isBeastId(beast.species)) return;
  if (evolutions.length) {
    let previous = fromLevel;
    for (const [index, evolution] of evolutions.entries()) {
      if (previous !== fromLevel)
        await new Promise<void>((resolve) => window.setTimeout(resolve, 300));
      const next = index === evolutions.length - 1 ? toLevel : evolution.level;
      await showEvolution(
        app,
        save,
        { ...beast, species: beast.species },
        evolution,
        previous,
        next,
      );
      previous = evolution.level;
    }
    return;
  }
  if (source === "battle") return;
  const { name, element } = beastStats(beast.species, toLevel);
  const { dialog, open, closed } = cityDialog(app, "靈獸升級", "beast-levelup");
  const heading =
    source === "lot"
      ? "投資成功"
      : source === "start"
        ? "經過起點"
        : "靈獸升級";
  dialog.innerHTML = `<div class="beast-levelup-sparkle" aria-hidden="true"></div>
    <div class="beast-levelup-copy"><h2>${heading}</h2><p>${name} 升到 Lv${toLevel}</p></div>
    <form method="dialog"><button autofocus>確定</button></form>`;
  const sparkle = dialog.querySelector<HTMLElement>(".beast-levelup-sparkle")!;
  open();
  playEffect("beast_levelup");
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    void loadLevelSparkle(element)
      .then((url) => {
        if (!dialog.open) return;
        sparkle.style.backgroundImage = `url("${url}")`;
        const positions = Array.from({ length: 6 }, (_, frame) => ({
          backgroundPosition: sheetPosition(frame, 3),
          easing: "steps(1, end)",
          opacity: 1,
        }));
        sparkle.animate([...positions, { opacity: 0 }], {
          duration: 500,
          fill: "forwards",
        });
      })
      .catch(() => {});
  }
  await closed;
}

export async function showPartyGrowth(
  app: HTMLElement,
  save: Save,
  growths: BeastLevelUp[],
  source: Parameters<typeof showBeastGrowth>[3],
) {
  const active = growths.filter(
    ({ fromLevel, toLevel }) => toLevel > fromLevel,
  );
  if (!active.length) return;
  if (active.length === 1) return showBeastGrowth(app, save, active[0], source);
  const featured = active.find(({ evolutions }) => evolutions.length);
  if (featured) await showBeastGrowth(app, save, featured, source);
  const remaining = active.filter(
    (growth) =>
      growth !== featured && (source !== "battle" || growth.evolutions.length),
  );
  if (!remaining.length) return;
  const { dialog, closed, open } = cityDialog(
    app,
    "隊伍成長",
    "beast-levelup beast-party-growth",
  );
  dialog.innerHTML = `<div class="beast-levelup-copy"><h2>${source === "battle" ? "隊伍進化" : "經過起點・隊伍成長"}</h2>
    <ul>${remaining
      .map(
        ({
          beast,
          fromLevel,
          toLevel,
          evolutions,
        }) => `<li>${beastLabel(save, beast)} Lv${fromLevel} → Lv${toLevel}
      ${evolutions.map(({ from, to }) => `<div>進化：${from} → ${to}</div>`).join("")}</li>`,
      )
      .join("")}</ul></div>
    <form method="dialog"><button autofocus>確定</button></form>`;
  open();
  playEffect("beast_levelup");
  await closed;
}
