import manifest from "../art/fx/ringdash/manifest.json";
import { beastRank } from "./data/beasts";
import "./battle-fx.css";

const layers = new Map(manifest.layers.map((layer) => [layer.file, layer]));
const tuning = {
  plate: {
    duration: 620,
    pop: 120,
    fade: 0.14,
    allyGap: 6,
    enemyGap: 20,
    small: 150,
  },
  anchors: { headX: 0.34, headY: 0.4, bodyY: 0.58, hitY: 0.55 },
  glint: { start: 30, duration: 330, peak: 0.75, turn: 0.2, scale: 0.6 },
  lance: {
    start: 190,
    charge: 100,
    travel: 32,
    fade: 98,
    distance: 0.55,
    clearance: 0.25,
  },
  ring: {
    duration: 560,
    expand: 0.38,
    open: 200,
    fade: 380,
    separation: 0.3,
    stages: [
      [{ width: 0.9, y: 0, rotation: 0, flip: 1 }],
      [
        { width: 0.92 / 0.85, y: 0, rotation: 0.22, flip: 1 },
        { width: 0.92 / 0.85, y: 0, rotation: -0.22, flip: -1 },
      ],
      [
        { width: (0.95 * 1.12) / 0.85, y: -1, rotation: 0, flip: 1 },
        { width: (0.95 * 0.98) / 0.85, y: 0, rotation: 0, flip: -1 },
        { width: (0.95 * 0.88) / 0.85, y: 1, rotation: 0, flip: 1 },
      ],
    ],
  },
  node: { start: 170, peak: 120, settle: 190, duration: 380 },
  bolt: {
    length: 1.04,
    height: 0.3,
    stagger: 15,
    variants: [55, 55, 70],
    x: 6,
    y: 5,
  },
  tint: { duration: 130, opacity: 0.18 },
  shake: {
    start: 10,
    duration: 140,
    points: [
      [0, 0],
      [3, -2],
      [-3, 2],
      [2, 1],
      [0, 0],
    ],
  },
  burst: {
    prism: [
      [40, 70],
      [100, 110],
      [190, 240],
    ],
    thunder: [
      [20, 70],
      [80, 110],
      [170, 240],
    ],
    scale: [
      [0.7, 1],
      [1, 1.1],
      [1.15, 1.25],
    ],
  },
  reduced: { fade: 120, strike: 160, burst: 200 },
} as const;

const urls = import.meta.glob<string>("../art/fx/ringdash/*.webp", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});
const url = (file: string) => urls[`../art/fx/ringdash/${file}`];
const decoded = new Set<string>();
let preloading: Promise<void> | undefined;

function preload() {
  return (preloading ??= Promise.all(
    Object.keys(urls).map(async (path) => {
      const image = new Image();
      image.src = urls[path];
      try {
        await image.decode();
        decoded.add(urls[path]);
      } catch {
        // A missing asset must not interrupt a turn.
      }
    }),
  ).then(() => undefined));
}

type Side = "ally" | "opponent";
type Point = { x: number; y: number };
type Layer = (typeof manifest.layers)[number];
type Options = {
  skill: string;
  side: Side;
  caster: HTMLElement;
  target: HTMLElement;
  level: number;
  owner?: string;
  subtitle?: string;
};

export const isInkSkill = (side: Side, owner?: string) =>
  side === "opponent" && owner === "影";
export const boltVariant = (bolt: number, flash: number) =>
  ((bolt + flash) % 3) + 1;

function frameRect(actor: HTMLElement) {
  const frame = [...actor.querySelectorAll(".battle-frame")].find(
    (image) => getComputedStyle(image).display === "block",
  );
  return (
    frame ??
    actor.querySelector(".hunter-body-silhouette") ??
    actor.querySelector(".hunter-pose") ??
    actor
  ).getBoundingClientRect();
}

function center(rect: DOMRect, fraction: number): Point {
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height * fraction,
  };
}

function line(from: Point, to: Point) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return { angle: Math.atan2(dy, dx), distance: Math.hypot(dx, dy) };
}

const translate = (x: number, y: number) => `translate(${x}px, ${y}px)`;
const rotate = (angle: number) => `rotate(${angle}rad)`;
const scale = (size: number, flip = 1) => `scale(${size * flip}, ${size})`;

function play(
  element: HTMLElement,
  frames: Keyframe[],
  delay: number,
  duration: number,
  phase: "charge" | "strike",
  fill: FillMode = "none",
) {
  const visibleFrames = element.classList.contains("battle-fx-sprite")
    ? frames.map((frame) => ({ ...frame, visibility: "visible" }))
    : frames;
  const animation = element.animate(
    visibleFrames.length === 1
      ? [visibleFrames[0], visibleFrames[0]]
      : visibleFrames,
    { delay, duration, fill },
  );
  animation.id = `battle-fx-${phase}`;
  return animation;
}

type Effect = {
  h: number;
  reduced: boolean;
  stage: HTMLElement;
  rank: number;
  layer: HTMLElement;
  body: Point;
  head: Point;
  aim: Point;
  direction: number;
  hit: () => Point;
  draw: (
    name: string,
    tag: string,
    at: Point,
    dimensions?: { width: number; height: number },
  ) => HTMLElement;
  burst: (kind: "prism" | "thunder") => void;
  source: (name: string) => string;
};

const asset = (name: string) => layers.get(`${name}.webp`)!;

function prism(effect: Effect) {
  const { head, aim, h, reduced, draw } = effect;
  const { angle, distance } = line(head, aim);
  const { glint, lance } = tuning;
  const { tip, base, width_in_actor_heights: width } = asset("prism_lance");
  const d =
    Math.max((tip!.x - base!.x) * width * h, lance.distance * distance) +
    lance.clearance * h;
  const tipAt = {
    x: head.x + d * Math.cos(angle),
    y: head.y + d * Math.sin(angle),
  };
  let crystal: HTMLElement | undefined;
  let charge: Animation | undefined;
  if (!reduced) {
    const star = draw("prism_glint", "glint", head);
    play(
      star,
      [
        { transform: scale(0.2 * glint.scale), opacity: 0 },
        {
          transform: `${rotate(glint.turn)} ${scale(glint.scale)}`,
          opacity: 1,
          offset: glint.peak,
        },
        {
          transform: `${rotate(glint.turn)} ${scale(1.25 * glint.scale)}`,
          opacity: 0,
        },
      ],
      glint.start,
      glint.duration,
      "charge",
    );
    crystal = draw("prism_lance", "lance", tipAt);
    charge = play(
      crystal,
      [
        { transform: `${rotate(angle)} ${scale(0.4)}`, opacity: 0 },
        { transform: `${rotate(angle)} ${scale(1)}`, opacity: 1 },
      ],
      lance.start,
      lance.charge,
      "charge",
      "forwards",
    );
  }
  return () => {
    const hit = effect.hit();
    const { angle: strikeAngle } = line(head, hit);
    if (!crystal) {
      crystal = draw("prism_lance", "lance", hit);
      play(
        crystal,
        [{ opacity: 1, transform: rotate(strikeAngle) }],
        0,
        tuning.reduced.strike,
        "strike",
      );
    } else {
      charge?.cancel();
      const from = rotate(strikeAngle);
      const to = `${translate(hit.x - tipAt.x, hit.y - tipAt.y)} ${from}`;
      play(
        crystal,
        [
          {
            transform: `translate(0px, 0px) ${from} ${scale(1)}`,
            opacity: 1,
            easing: "ease-in",
          },
          {
            transform: `${to} ${scale(1)}`,
            opacity: 1,
            offset: lance.travel / (lance.travel + lance.fade),
          },
          { transform: `${to} ${scale(0.85)}`, opacity: 0 },
        ],
        0,
        lance.travel + lance.fade,
        "strike",
      );
    }
    effect.burst("prism");
  };
}

function thunder(effect: Effect) {
  const { layer, stage, body, direction, rank, h, reduced, draw, source } =
    effect;
  const { ring, node, bolt, tint, shake } = tuning;
  const art = asset("thunder_ring");
  const arena = stage.matches(".hunter-arena")
    ? stage.getBoundingClientRect()
    : undefined;
  const nodes = ring.stages[rank].map(({ width, y, rotation, flip }, index) => {
    const w = art.width_in_actor_heights * h * width;
    const height = (w * art.size[1]) / art.size[0];
    const shift = h * y * ring.separation;
    // Give the ring room to open when the boss arena puts the caster near an edge.
    const halfWidth =
      (w * Math.cos(rotation) + height * Math.abs(Math.sin(rotation))) * 0.55;
    const center = arena
      ? {
          ...body,
          x:
            halfWidth * 2 >= arena.width
              ? arena.left + arena.width / 2
              : Math.max(
                  arena.left + halfWidth,
                  Math.min(arena.right - halfWidth, body.x),
                ),
        }
      : body;
    const image = draw("thunder_ring", "ring", center, { width: w, height });
    const transform = (dy: number, size: number) =>
      `${translate(0, dy)} ${rotate(rotation)} ${scale(size, flip)}`;
    play(
      image,
      reduced
        ? [
            { transform: transform(shift, 1), opacity: 0 },
            {
              transform: transform(shift, 1),
              opacity: 1,
              offset: tuning.reduced.fade / ring.duration,
            },
            {
              transform: transform(shift, 1),
              opacity: 1,
              offset: ring.fade / ring.duration,
            },
            { transform: transform(shift, 1), opacity: 0 },
          ]
        : [
            { transform: transform(0, 0.45), opacity: 0 },
            {
              transform: transform(0, 0.96),
              opacity: 0.94,
              offset: ring.open / ring.duration,
            },
            {
              transform: transform(shift * 0.15, 1),
              opacity: 1,
              offset: ring.expand,
            },
            {
              transform: transform(shift, 1.04),
              opacity: 1,
              offset: node.peak / ring.duration + node.start / ring.duration,
            },
            {
              transform: transform(shift, 1.04),
              opacity: 1,
              offset: ring.fade / ring.duration,
            },
            { transform: transform(shift, 1.28), opacity: 0 },
          ],
      0,
      ring.duration,
      "charge",
    );

    const edgeX = rank === 1 && index === 1 ? 0 : (direction * w) / 2;
    const edgeY = rank === 1 && index === 1 ? -height / 2 : 0;
    const point = {
      x: center.x + edgeX * Math.cos(rotation) - edgeY * Math.sin(rotation),
      y:
        center.y +
        shift +
        edgeX * Math.sin(rotation) +
        edgeY * Math.cos(rotation),
    };
    const spark = draw(`node_spark_${(index % 2) + 1}`, "node", point);
    play(
      spark,
      [
        { transform: scale(reduced ? 1 : 0.3), opacity: 0 },
        {
          transform: scale(reduced ? 1 : 1.15),
          opacity: 1,
          offset: node.peak / node.duration,
        },
        {
          transform: scale(1),
          opacity: 1,
          offset: node.settle / node.duration,
        },
        { transform: scale(reduced ? 1 : 0.6), opacity: 0 },
      ],
      node.start,
      node.duration,
      "charge",
    );
    return point;
  });

  return () => {
    if (!reduced) {
      const wash = document.createElement("div");
      wash.className = "battle-fx-tint";
      layer.prepend(wash);
      const rise = -Math.min(...shake.points.map(([, y]) => y));
      stage.style.setProperty("--battle-fx-shake-rise", `${rise}px`);
      play(
        wash,
        [{ opacity: 0 }, { opacity: tint.opacity }, { opacity: 0 }],
        0,
        tint.duration,
        "strike",
      );
    }
    const hit = effect.hit();
    nodes.forEach((point, index) => {
      const spread = index - (nodes.length - 1) / 2;
      const end = { x: hit.x + spread * bolt.x, y: hit.y + spread * bolt.y };
      const { angle, distance } = line(point, end);
      const wrapper = draw(
        `thunder_bolt_${reduced ? 1 : boltVariant(index, 0)}`,
        "bolt",
        point,
        {
          width: distance * bolt.length,
          height: h * bolt.height,
        },
      );
      const delay = reduced ? 0 : index * bolt.stagger;
      const duration = reduced
        ? tuning.reduced.strike
        : bolt.variants.reduce<number>((total, time) => total + time, 0);
      play(
        wrapper,
        [{ opacity: 1, transform: rotate(angle) }],
        delay,
        duration,
        "strike",
      );
      if (!reduced) {
        // Discrete image swaps keep each bolt on a single img while its wrapper holds the geometry.
        play(
          wrapper.querySelector("img")!,
          [
            ...bolt.variants.map((_, flash) => ({
              content: `url("${source(`thunder_bolt_${boltVariant(index, flash)}`)}")`,
              offset:
                bolt.variants
                  .slice(0, flash)
                  .reduce<number>((total, time) => total + time, 0) / duration,
              easing: "steps(1, end)",
            })),
            {
              offset: 1,
              content: `url("${source(`thunder_bolt_${boltVariant(index, 2)}`)}")`,
            },
          ],
          delay,
          duration,
          "strike",
        );
      }
    });
    effect.burst("thunder");
    if (reduced) return;
    return play(
      stage,
      shake.points.map(([x, y]) => ({ transform: translate(x, y) })),
      shake.start,
      shake.duration,
      "strike",
    );
  };
}

const skillFx = new Map<string, (effect: Effect) => () => Animation | void>([
  ["稜衝", prism],
  ["環雷", thunder],
]);

function begin({
  skill,
  side,
  caster,
  target,
  level,
  owner,
  subtitle,
}: Options) {
  const stage = caster.closest<HTMLElement>(".battle-stage, .hunter-arena")!;
  const rank = beastRank(level);
  const ink = isInkSkill(side, owner);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pose = frameRect(caster);
  const casterRect = caster.getBoundingClientRect();
  const h = casterRect.height;
  const { anchors, plate: plateStyle } = tuning;
  const body = center(pose, anchors.bodyY);
  const hit = () => center(frameRect(target), anchors.hitY);
  const aim = hit();
  const direction = body.x < aim.x ? 1 : -1;
  const head = center(pose, anchors.headY);
  head.x += direction * pose.width * anchors.headX;

  const layer = document.createElement("div");
  const drawEffect = skillFx.get(skill);
  if (drawEffect) layer.className = "battle-fx";
  const status = {
    skill,
    side,
    stage: String(rank + 1),
    ink: String(ink),
    phase: "charge",
    reduced: String(reduced),
  };
  if (drawEffect) Object.assign(layer.dataset, status);
  layer.setAttribute("aria-hidden", "true");
  stage.append(layer);

  const plate = document.createElement("div");
  plate.className = "battle-skill-plate";
  Object.assign(plate.dataset, status);
  const palette = manifest.plate[ink ? "ink" : "light"];
  for (const [key, value] of Object.entries({
    top: palette.bg[0],
    bottom: palette.bg[1],
    text: palette.text,
    line: palette.line,
  })) {
    plate.style.setProperty(`--plate-${key}`, value);
  }
  if (h < plateStyle.small) plate.style.fontSize = "16px";
  if (subtitle) {
    const caption = document.createElement("small");
    caption.textContent = subtitle;
    plate.append(caption);
  }
  const name = document.createElement("strong");
  name.textContent = skill;
  plate.append(name);
  layer.append(plate);
  const bounds = stage.getBoundingClientRect();
  const dialog = stage.closest("dialog")!;
  const hudBottom = dialog
    .querySelector(".battle-hud, .hunter-header")!
    .getBoundingClientRect().bottom;
  const handTop =
    dialog
      .querySelector(".battle-hand, .hunter-controls")
      ?.getBoundingClientRect().top || bounds.bottom;
  const desiredY =
    side === "ally"
      ? pose.top - plateStyle.allyGap - plate.offsetHeight
      : casterRect.bottom + plateStyle.enemyGap;
  const log = stage.querySelector(".hunter-log")?.getBoundingClientRect();
  const halfPlate = plate.offsetWidth * 0.54;
  const aboveLog =
    log &&
    log.height &&
    body.x + halfPlate > log.left &&
    body.x - halfPlate < log.right;
  const top = aboveLog ? Math.max(hudBottom, bounds.top) : hudBottom;
  const bottom = aboveLog ? log.top : handTop;
  plate.style.left = `${body.x - bounds.left}px`;
  plate.style.top = `${Math.min(Math.max(desiredY, top + plateStyle.allyGap), bottom - plate.offsetHeight - plateStyle.allyGap) - bounds.top}px`;
  play(
    plate,
    [
      { transform: scale(reduced ? 1 : 0.7), opacity: 0 },
      {
        transform: scale(reduced ? 1 : 1.08),
        opacity: 1,
        offset: (plateStyle.pop / plateStyle.duration) * 0.65,
      },
      {
        transform: scale(1),
        opacity: 1,
        offset: plateStyle.pop / plateStyle.duration,
      },
      { transform: scale(1), opacity: 1, offset: 1 - plateStyle.fade },
      { transform: scale(1), opacity: 0 },
    ],
    0,
    plateStyle.duration,
    "charge",
  );

  const bursts: HTMLElement[] = [];
  const source = (name: string) => {
    const row = asset(name);
    return url(ink ? row.ink : row.file);
  };
  const mount = (
    row: Layer,
    tag: string,
    point: Point,
    host: HTMLElement,
    dimensions?: { width: number; height: number },
  ) => {
    const origin = host === layer ? bounds : host.getBoundingClientRect();
    const wrapper = document.createElement("div");
    wrapper.className = "battle-fx-sprite";
    wrapper.setAttribute("aria-hidden", "true");
    wrapper.style.left = `${point.x - origin.left}px`;
    wrapper.style.top = `${point.y - origin.top}px`;
    const width = dimensions?.width ?? row.width_in_actor_heights * h;
    const height = dimensions?.height ?? (width * row.size[1]) / row.size[0];
    const image = document.createElement("img");
    image.setAttribute(`data-${tag}`, "");
    image.src = url(ink ? row.ink : row.file);
    image.alt = "";
    image.draggable = false;
    Object.assign(image.style, {
      width: `${width}px`,
      height: `${height}px`,
      left: `${-row.anchor[0] * width}px`,
      top: `${-row.anchor[1] * height}px`,
    });
    wrapper.append(image);
    if (host === target) {
      const hits = target.querySelector(".battle-hits");
      if (hits) hits.before(wrapper);
      else target.append(wrapper);
      bursts.push(wrapper);
    } else {
      layer.append(wrapper);
    }
    return wrapper;
  };
  const burst: Effect["burst"] = (kind) => {
    const point = hit();
    tuning.burst[kind].forEach(([start, duration], index) => {
      if (reduced && index !== 1) return;
      const wrapper = mount(
        asset(`${kind}_burst_${index + 1}`),
        "burst",
        point,
        target,
      );
      wrapper.firstElementChild!.setAttribute("data-burst", String(index + 1));
      const [initial, final] = tuning.burst.scale[index];
      play(
        wrapper,
        [
          { opacity: 1, transform: scale(reduced ? 1 : initial) },
          {
            opacity: reduced || index === 2 ? 0 : 1,
            transform: scale(reduced ? 1 : final),
          },
        ],
        start,
        reduced ? tuning.reduced.burst : duration,
        "strike",
      );
    });
  };

  const ready =
    drawEffect &&
    manifest.layers
      .filter((row) => row.skill === skill)
      .every((row) => decoded.has(url(ink ? row.ink : row.file)));
  const strike =
    ready && drawEffect
      ? drawEffect({
          h,
          reduced,
          stage,
          rank,
          layer,
          body,
          head,
          aim,
          direction,
          hit,
          source,
          burst,
          draw: (name, tag, point, dimensions) =>
            mount(asset(name), tag, point, layer, dimensions),
        })
      : undefined;
  let shake: Animation | undefined;
  return {
    strike() {
      layer.dataset.phase = plate.dataset.phase = "strike";
      shake = strike?.() ?? undefined;
    },
    clear() {
      if (shake) {
        shake.cancel();
        stage.style.removeProperty("--battle-fx-shake-rise");
      }
      for (const root of [layer, ...bursts]) {
        for (const animation of root.getAnimations({ subtree: true }))
          animation.cancel();
        root.remove();
      }
    },
  };
}

export const battleFx = { begin, preload };
