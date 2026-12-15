import { mapCardTuning as tuning } from "./data/map-card-tuning";
import { mapCardFxArt } from "./map-card-art";
import { mapCardFace } from "./map-card-face";
import type { MapCardId } from "./data/map-cards";
import { effectMotion, orbitFrames } from "./effect-motion";
import "./map-card-fx.css";

const svgNS = "http://www.w3.org/2000/svg";
type Handle = { stop(): void };

function mount(
  host: SVGGElement,
  name: string,
  placement: "front" | "back" = "front",
  onStop?: () => void,
) {
  const root = document.createElementNS(svgNS, "g");
  root.classList.add("map-status-fx");
  root.dataset.mapStatus = name;
  root.setAttribute("aria-hidden", "true");

  const pawn = host.matches(".board-pawn, .board-rival");
  const tileFace = host.querySelector<SVGImageElement>(".paver-top");
  const pawnArt = host.querySelector<SVGImageElement>(
    'image[data-pose="stand"]',
  );
  const size = pawnArt?.height.baseVal.value ?? host.getBBox().width;
  const tileTransform = tileFace?.transform.baseVal.getItem(0).matrix;
  const x = pawn ? 0 : (tileTransform?.e ?? 0);
  const y = pawn ? 0 : (tileTransform?.f ?? 0);
  root.setAttribute("transform", `translate(${x} ${y})`);
  const tileY = tileTransform
    ? Math.hypot(tileTransform.b, tileTransform.d) /
      Math.hypot(tileTransform.a, tileTransform.c)
    : 0.45;
  if (name === "rentup" && tileFace) tileFace.after(root);
  else if (placement === "back") host.prepend(root);
  else host.append(root);
  const motion = effectMotion(root, onStop);

  function sprite(
    name: string,
    width: number,
    x: number,
    y: number,
    fallback?: (parent: SVGGElement, width: number) => void,
    height = width,
    onError?: () => void,
  ) {
    const url = mapCardFxArt(name);
    if (!url && !fallback) return;
    const anchor = document.createElementNS(svgNS, "g");
    anchor.setAttribute("transform", `translate(${x} ${y})`);
    const moving = document.createElementNS(svgNS, "g");
    moving.dataset.layer = name;
    root.append(anchor);
    anchor.append(moving);
    if (!url) {
      fallback?.(moving, width);
      return moving;
    }
    const image = document.createElementNS(svgNS, "image");
    image.setAttribute("x", String(-width / 2));
    image.setAttribute("y", String(-height / 2));
    image.setAttribute("width", String(width));
    image.setAttribute("height", String(height));
    image.addEventListener(
      "error",
      () => {
        image.remove();
        if (fallback) fallback(moving, width);
        else anchor.remove();
        onError?.();
      },
      { once: true },
    );
    image.setAttribute("href", url);
    moving.append(image);
    return moving;
  }

  return { host, root, motion, size, tileY, sprite };
}

function oval(className: string, ratio = 1) {
  return (parent: SVGGElement, size: number) => {
    const shape = document.createElementNS(svgNS, "ellipse");
    shape.classList.add(className);
    shape.setAttribute("rx", String(size / 2));
    shape.setAttribute("ry", String((size * ratio) / 2));
    parent.append(shape);
  };
}

let gradientId = 0;

function shieldGlass(parent: SVGGElement, diameter: number) {
  const id = `map-status-shield-fill-${++gradientId}`;
  parent.innerHTML = `<radialGradient id="${id}">
    <stop stop-color="#dff6ff" stop-opacity=".05"/>
    <stop offset=".6" stop-color="#dff6ff" stop-opacity=".10"/>
    <stop offset=".92" stop-color="#8fd8ff" stop-opacity=".34"/>
    <stop offset="1" stop-color="#8fd8ff" stop-opacity=".5"/>
  </radialGradient>
  <circle data-layer="shield_glass" r="${(diameter / 2) * 0.97}"
    fill="url(#${id})" stroke="#eaf9ff" stroke-opacity=".9"
    stroke-width="${Math.max(1.5, diameter * 0.025)}"/>`;
}

function mirrorFallback(parent: SVGGElement, size: number) {
  const id = `map-status-mirror-fill-${++gradientId}`;
  oval("map-status-mirror", 1.2)(parent, size);
  parent.firstElementChild!.setAttribute("fill", `url(#${id})`);
  parent.insertAdjacentHTML(
    "afterbegin",
    `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
    <stop stop-color="#d8e8e3" stop-opacity=".65"/>
    <stop offset=".45" stop-color="white"/>
    <stop offset=".58" stop-color="#deedef" stop-opacity=".55"/>
    <stop offset="1" stop-color="#d8e8e3" stop-opacity=".75"/>
  </linearGradient>`,
  );
}

function shineFallback(parent: SVGGElement, size: number) {
  const id = `map-status-mirror-shine-${++gradientId}`;
  oval("map-status-shine")(parent, size);
  parent.firstElementChild!.setAttribute("fill", `url(#${id})`);
  parent.insertAdjacentHTML(
    "afterbegin",
    `<radialGradient id="${id}">
    <stop stop-color="white"/>
    <stop offset="1" stop-color="white" stop-opacity="0"/>
  </radialGradient>`,
  );
}

function label(text: string) {
  return (parent: SVGGElement, size: number) => {
    const shape = document.createElementNS(svgNS, "text");
    shape.classList.add("map-status-label");
    shape.setAttribute("font-size", String(size * 0.8));
    shape.textContent = text;
    parent.append(shape);
  };
}

function seal(parent: SVGGElement, size: number) {
  parent.innerHTML = `<path class="map-status-seal" d="M${-size / 2} ${-size / 5}L${size / 2} ${size / 5}M${-size / 2} ${size / 5}L${size / 2} ${-size / 5}" stroke-width="${size * 0.13}"/><circle r="${size * 0.09}" fill="#b93933"/>`;
}

type Layer = ReturnType<typeof mount>;

function loop(
  layer: Layer,
  node: Element | undefined,
  frames: Keyframe[],
  duration: number,
  delay = 0,
) {
  if (node && !layer.motion.reduced)
    return layer.motion.play(node, frames, {
      duration,
      delay,
      iterations: Infinity,
    });
}

function orbit(
  layer: Layer,
  name: string,
  count: number,
  width: number,
  y: number,
  rx: number,
  ry: number,
  period: number,
  options: {
    reverse?: boolean;
    fallback?: ReturnType<typeof label>;
    sway?: boolean;
    shimmer?: [number, number];
    artScale?: number;
  } = {},
) {
  for (let i = 0; i < count; i++) {
    const phase = (i * 2 * Math.PI) / count;
    const frames = orbitFrames(rx, ry, phase, options.reverse);
    const node = layer.sprite(name, width, 0, y, options.fallback);
    if (!node) continue;
    node.style.transform = frames[0].transform;
    loop(layer, node, frames, period);
    const art = node.firstElementChild ?? undefined;
    if (art && options.artScale) {
      const scaled = document.createElementNS(svgNS, "g");
      scaled.setAttribute("transform", `scale(${options.artScale})`);
      node.append(scaled);
      scaled.append(art);
    }
    const [dim, bright] = options.shimmer ?? [0.45, 1];
    loop(
      layer,
      art,
      options.sway
        ? [
            { transform: "rotate(-3deg)" },
            { transform: "rotate(3deg)" },
            { transform: "rotate(-3deg)" },
          ]
        : [{ opacity: dim }, { opacity: bright }, { opacity: dim }],
      1200,
      -i * 190,
    );
  }
}

function rise(
  layer: Layer,
  name: string,
  count: number,
  width: number,
  height: number,
  y: number,
  duration: number,
  kind: "smoke" | "coin" | "spark",
) {
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * width * 0.42;
    const staticY = y - (height * i) / count;
    const node = layer.sprite(name, width, x, staticY);
    if (!node) continue;
    const shift = i % 2 ? width * 0.42 : -width * 0.42;
    const start = (height * i) / count;
    const endScale = kind === "smoke" ? 1.8 : kind === "spark" ? 0.4 : 0.8;
    const frames = [
      { opacity: 0, transform: `translateY(${start}px)` },
      {
        opacity: 0.8,
        transform: `translate(${shift}px,${start - height * 0.4}px) scale(${kind === "smoke" ? 1.35 : 0.9}) scaleX(${kind === "coin" ? 0.3 : 1})`,
      },
      {
        opacity: 0,
        transform: `translateY(${start - height}px) scale(${endScale})`,
      },
    ];
    if (kind === "spark") {
      if (!layer.motion.reduced)
        layer.motion.play(node, frames, {
          duration,
          delay: i * 120,
          fill: "both",
        });
    } else loop(layer, node, frames, duration, (-i * duration) / count);
  }
}

export function showShield(pawn: SVGGElement) {
  const layer = mount(pawn, "shield");
  const { size, motion } = layer;
  const diameter = size * 1.35;
  const centerY = -size * 0.55;
  const glass = layer.sprite(
    "shield_glass",
    diameter,
    0,
    centerY,
    shieldGlass,
  )!;
  const bubble = layer.sprite("shield_bubble", diameter, 0, centerY);
  const sphere = document.createElementNS(svgNS, "g");
  sphere.classList.add("map-status-shield-sphere");
  glass.parentElement!.append(sphere);
  sphere.append(glass);
  if (bubble) {
    const anchor = bubble.parentElement!;
    sphere.append(bubble);
    anchor.remove();
  }
  sphere.style.opacity = "0.96";
  loop(
    layer,
    sphere,
    [{ opacity: 0.92 }, { opacity: 1 }, { opacity: 0.92 }],
    1600,
  );
  if (!motion.reduced)
    motion.play(
      sphere,
      [
        { transform: "scale(0.6)" },
        { transform: "scale(1.05)", offset: 0.7 },
        { transform: "scale(1)" },
      ],
      { duration: 300, easing: "ease-out" },
    );
  orbit(
    layer,
    "sparkle_white",
    6,
    size * 0.2,
    centerY,
    diameter * 0.46,
    diameter * 0.2,
    5000,
    // Keep the far-side stars readable at both board scales.
    { shimmer: [0.65, 1], artScale: 1.1 },
  );
  return {
    stop: motion.stop,
    pulse() {
      if (!motion.reduced)
        motion.play(
          layer.root,
          [
            { opacity: 1, filter: "brightness(1)" },
            { opacity: 1, filter: "brightness(1.7)", offset: 0.25 },
            { opacity: 0, filter: "brightness(1.15)" },
          ],
          { duration: tuning.shieldImpactMs, fill: "forwards" },
        );
    },
  };
}

export function pulseShield(handle: ReturnType<typeof showShield>) {
  handle.pulse();
}

export function playMirror(
  pawn: SVGGElement,
  fromSide: "left" | "right",
  options: { card?: MapCardId } = {},
) {
  const layer = mount(pawn, "mirror");
  const { size, motion, root } = layer;
  const side = fromSide === "left" ? -1 : 1;
  const x = side * size * 0.8;
  const y = -size * 0.5;
  const mirror = layer.sprite("mirror", size * 0.52, x, y, mirrorFallback);
  const shine = layer.sprite("sparkle_white", size * 0.45, x, y, shineFallback);
  if (motion.reduced) {
    motion.fade(600);
  } else {
    if (mirror)
      motion.play(
        mirror,
        [
          { opacity: 0, transform: `scale(0.5) rotate(${side * 3}deg)` },
          { opacity: 1, transform: "scale(1)", offset: 0.21 },
          { opacity: 1, offset: 0.79 },
          { opacity: 0 },
        ],
        { duration: 1200, fill: "both" },
      );
    if (shine)
      motion.play(
        shine,
        [
          { opacity: 0, transform: "scale(0.3)" },
          { opacity: 1, transform: "scale(1.2)" },
          { opacity: 0, transform: "scale(1.2)" },
        ],
        { delay: 480, duration: 300, fill: "both" },
      );
    if (options.card) {
      const card = document.createElementNS(svgNS, "foreignObject");
      card.setAttribute("width", String(size * 0.37));
      card.setAttribute("height", String(size * 0.51));
      card.setAttribute("x", String(x - size * 0.185));
      card.setAttribute("y", String(y - size * 0.255));
      const face = document.createElement("div");
      face.className = "map-status-card";
      face.innerHTML = mapCardFace(options.card);
      card.append(face);
      root.append(card);
      const origin = `translateX(${side * size * 0.85}px)`;
      motion.play(
        card,
        [
          { opacity: 0, transform: origin },
          { opacity: 1, transform: "translate(0)", offset: 0.37 },
          {
            opacity: 1,
            transform: `translate(${side * size * 0.42}px,${-size * 0.32}px) rotate(${side * 16}deg)`,
            offset: 0.67,
          },
          { opacity: 0, transform: origin },
        ],
        { delay: 180, duration: 820, fill: "both" },
      );
    }
    motion.expire(1200);
  }
  return { stop: motion.stop };
}

export function showClosure(tile: SVGGElement): Handle {
  const layer = mount(tile, "closure");
  const { size, motion } = layer;
  const removeSmoke = () =>
    layer.root
      .querySelectorAll('[data-layer="closure_smoke"]')
      .forEach((node) => node.parentElement?.remove());
  const stamp = layer.sprite(
    "closure_seal",
    size * 0.55,
    0,
    0,
    seal,
    undefined,
    removeSmoke,
  );
  if (stamp) {
    stamp.style.transform = "rotate(-8deg)";
    if (!motion.reduced)
      motion.play(
        stamp,
        [
          { opacity: 0, transform: "rotate(-8deg) scale(1.25)" },
          { opacity: 1, transform: "rotate(-8deg) scale(1)" },
        ],
        300,
      );
  }
  if (mapCardFxArt("closure_seal"))
    rise(
      layer,
      "closure_smoke",
      motion.reduced ? 1 : 3,
      size * 0.25,
      size * 0.75,
      -size * 0.18,
      2200,
      "smoke",
    );
  return { stop: motion.stop };
}

export function showRentUp(tiles: readonly SVGGElement[]): Handle {
  const effects = tiles.map((tile) => {
    const layer = mount(tile, "rentup");
    const { size, tileY, motion } = layer;
    const removeCoins = () =>
      layer.root
        .querySelectorAll('[data-layer="rentup_coin"]')
        .forEach((node) => node.parentElement?.remove());
    const badge = layer.sprite(
      "rentup_badge_x2",
      size * 0.44,
      size * 0.1,
      -size * 0.32,
      label("×2"),
      undefined,
      removeCoins,
    );
    const ring = layer.sprite(
      "rentup_ring",
      size * 1.05,
      0,
      0,
      oval("map-status-rent-ring", tileY),
      size * tileY,
      removeCoins,
    );
    // SVG images preserve their natural ratio unless explicitly projected onto the tile.
    ring?.querySelector("image")?.setAttribute("preserveAspectRatio", "none");
    loop(
      layer,
      badge,
      [
        { transform: "rotate(-3deg)" },
        { transform: "rotate(3deg)" },
        { transform: "rotate(-3deg)" },
      ],
      2400,
    );
    loop(
      layer,
      ring,
      [
        { opacity: 0.75, transform: "scale(1)" },
        { opacity: 1, transform: "scale(1.06)" },
        { opacity: 0.75, transform: "scale(1)" },
      ],
      1200,
    );
    if (mapCardFxArt("rentup_badge_x2") && mapCardFxArt("rentup_ring"))
      rise(layer, "rentup_coin", 5, size * 0.17, size * 0.85, 0, 1800, "coin");
    return motion;
  });
  return {
    stop() {
      effects.forEach(({ stop }) => stop());
    },
  };
}

export function showLost(pawn: SVGGElement): Handle {
  const layer = mount(pawn, "lost");
  const { size, motion, root } = layer;
  orbit(
    layer,
    "lost_question",
    3,
    size * 0.29,
    -size * 1.04,
    size * 0.48,
    size * 0.17,
    2800,
    { fallback: label("？"), sway: true },
  );
  orbit(
    layer,
    "sparkle_white",
    3,
    size * 0.12,
    -size * 1.04,
    size * 0.55,
    size * 0.22,
    2800,
    { reverse: true },
  );
  const art = pawn.querySelector(".pawn-art");
  const shake =
    art && !motion.reduced
      ? motion.play(
          art,
          [
            { transform: "rotate(-3deg)" },
            { transform: "rotate(3deg)" },
            { transform: "rotate(-3deg)" },
          ],
          { duration: 500, iterations: Infinity, composite: "add" },
        )
      : undefined;
  return {
    stop() {
      shake?.cancel();
      if (motion.reduced || !motion.active) {
        motion.stop();
        return;
      }
      motion.play(root, [{ opacity: 1 }, { opacity: 0 }], {
        duration: 250,
        fill: "forwards",
      });
      motion.expire(250);
    },
  };
}

export function playBeastAway(
  tile: SVGGElement,
  options: { beastArt?: Element } = {},
): Handle & { done: Promise<void> } {
  let finish!: () => void;
  const done = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const layer = mount(tile, "beastaway", "front", finish);
  const { size, motion } = layer;
  const trail = layer.sprite(
    "beastaway_trail",
    size * 0.77,
    0,
    motion.reduced ? -size * 0.23 : 0,
  );
  if (options.beastArt)
    motion.play(
      options.beastArt,
      motion.reduced
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [
            { opacity: 1, transform: "scale(1)" },
            { opacity: 0, transform: "scale(0.85)" },
          ],
      {
        duration: motion.reduced ? 180 : 600,
        fill: "forwards",
        composite: "add",
      },
    );
  if (!trail || motion.reduced) {
    if (trail)
      motion.play(
        trail,
        [
          { opacity: 1, offset: 0 },
          { opacity: 1, offset: 0.82 },
          { opacity: 0 },
        ],
        980,
      );
    motion.expire(trail ? 980 : 600);
  } else {
    motion.play(
      trail,
      [
        { transform: "scale(0.8)", opacity: 1 },
        {
          transform: `translateY(${-size * 0.55}px) scale(1.1)`,
          opacity: 1,
          offset: 0.77,
        },
        { transform: `translateY(${-size * 0.57}px) scale(1.1)`, opacity: 0 },
      ],
      { duration: 2600, fill: "both" },
    );
    rise(layer, "sparkle_gold", 7, size * 0.16, size * 0.78, 0, 1750, "spark");
    motion.expire(2600);
  }
  return { stop: motion.stop, done };
}

export function frozenFlakes(size: number) {
  return Array.from({ length: tuning.frozenFlakes }, (_, i) => {
    const angle = (i * 2 * Math.PI) / tuning.frozenFlakes;
    return {
      x: Math.cos(angle) * size * 0.58,
      y: (Math.sin(angle) * 0.48 - 0.55) * size,
      r: size * (0.034 + (i % 3) * 0.009),
      delay: -i * 470,
      duration: 3000 + (i % 4) * 310,
    };
  });
}

export function showFrozen(pawn: SVGGElement): Handle {
  const back = mount(pawn, "frozen", "back");
  const front = mount(pawn, "frozen");
  back.root.dataset.part = "back";
  front.root.dataset.part = "front";
  pawn.classList.add("map-status-frozen-pawn");
  const { size } = back;
  const width = size * tuning.frozenScale;
  const y = width * (0.5 - tuning.frozenAnchor);
  const fallback = oval("map-status-frozen-outline", 0.88);
  const handleFallback = () => {
    for (const layer of [back, front]) {
      const name = `frozen_${layer.root.dataset.part}`;
      layer.root
        .querySelector(`[data-layer="${name}"]`)
        ?.parentElement?.remove();
    }
    if (!back.root.querySelector(".map-status-frozen-outline"))
      back.sprite("frozen_outline", width * 0.65, 0, y, fallback);
  };
  if (mapCardFxArt("frozen_back") && mapCardFxArt("frozen_front")) {
    back.sprite("frozen_back", width, 0, y, undefined, width, handleFallback);
    front.sprite("frozen_front", width, 0, y, undefined, width, handleFallback);
  } else handleFallback();

  const mistId = `map-status-frost-${++gradientId}`;
  const mist = back.sprite(
    "frost_mist",
    width * 0.62,
    0,
    -size * 0.08,
    (parent, diameter) => {
      oval("map-status-frost-mist", 0.22)(parent, diameter);
      parent.firstElementChild!.setAttribute("fill", `url(#${mistId})`);
      parent.insertAdjacentHTML(
        "afterbegin",
        `<radialGradient id="${mistId}">
      <stop stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/>
    </radialGradient>`,
      );
    },
  );
  if (mist) mist.style.opacity = "0.35";
  loop(
    back,
    mist,
    [
      { transform: "scale(0.9)", opacity: 0.25 },
      { transform: "scale(1.12)", opacity: 0.45 },
      { transform: "scale(0.9)", opacity: 0.25 },
    ],
    3600,
  );

  for (const flake of frozenFlakes(size)) {
    const node = front.sprite(
      "snowflake",
      flake.r * 2,
      flake.x,
      flake.y,
      (parent) => {
        for (let i = 0; i < 6; i++) {
          const ray = document.createElementNS(svgNS, "path");
          const r = flake.r;
          ray.setAttribute(
            "d",
            `M0 0V${-r} M${-r * 0.23} ${-r * 0.68}L0 ${-r * 0.46}L${r * 0.23} ${-r * 0.68}`,
          );
          ray.setAttribute("transform", `rotate(${i * 60})`);
          ray.setAttribute("stroke-width", String(r * 0.16));
          parent.append(ray);
        }
      },
    );
    loop(
      front,
      node,
      [
        { transform: "scale(0.85)", opacity: 0.42 },
        {
          transform: `translate(${size * 0.06}px,${size * 0.1}px) scale(1.1)`,
          opacity: 1,
        },
        { transform: "scale(0.85)", opacity: 0.42 },
      ],
      flake.duration,
      flake.delay,
    );
  }

  front.sprite("frozen_label", size * 0.23, 0, size * 0.19, label("凍結中"));
  return {
    stop() {
      back.motion.stop();
      front.motion.stop();
      pawn.classList.remove("map-status-frozen-pawn");
    },
  };
}
