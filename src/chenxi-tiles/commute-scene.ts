import { commuteRush as rules } from "../data/chenxi-story";
import type { Run } from "../game/chenxi-commute";
import type { Save } from "../game/saves";
import { commuteProjection, type Orientation } from "./commute-projection";

const urls = import.meta.glob<string>("./commute-art/**/*.{jpg,webp}", {
  eager: true,
  query: "?url",
  import: "default",
});

const obstacles = {
  walker: [
    "ped_boy_backpack",
    "ped_girl_braids",
    "ped_woman_blazer",
    "ped_woman_phone",
  ],
  scooter: ["scooter_teal", "scooter_coral"],
};
type Obstacle = Run["obstacles"][number];
type Token = ReturnType<typeof createToken>;
type Point = ReturnType<ReturnType<typeof commuteProjection>["point"]>;

const artUrl = (file: string) => urls[`./commute-art/${file}`];
const street = (orientation: Orientation, phase: number) =>
  `bg/commute_street_${orientation}_p${phase}.jpg`;
const gate = (orientation: Orientation) => `bg/commute_gate_${orientation}.jpg`;
const runner = (gender: Save["gender"], pose: string) =>
  `characters/commute_${gender}_${pose}.webp`;
const effect = (name: string) => `fx/commute_${name}.webp`;
const runPose = (ms: number) => (Math.floor(ms / 120) % 2 ? "run_b" : "run_a");

export const commuteFinishMs = 2400;

export function commuteObstacleArt(
  type: Obstacle["type"],
  lane: number,
  spawnTick: number,
) {
  const variants = obstacles[type];
  return `npc/commute_${variants[(lane + spawnTick) % variants.length]}.webp`;
}

function createToken(
  type: "player" | Obstacle["type"],
  foot: number,
  height: number,
) {
  const node = document.createElement("span");
  node.className = `commute-token ${type}`;
  const label = document.createElement("span");
  label.className = "commute-label";
  label.textContent = { player: "你", walker: "路人", scooter: "機車" }[type];
  const art = document.createElement("img");
  art.alt = "";
  art.style.setProperty("--foot-anchor", `${(-100 * foot) / height}%`);
  node.append(label, art);
  return { node, art };
}

function place(node: HTMLElement, { x, y }: Point, height: number) {
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  node.style.setProperty("--token-height", `${height}px`);
}

export function createCommuteScene(
  dialog: HTMLDialogElement,
  gender: Save["gender"],
  careerPawn?: string,
) {
  const landscape = matchMedia("(orientation: landscape)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const preloaded = new Map<string, HTMLImageElement>();
  const orientation = (): Orientation =>
    landscape.matches ? "landscape" : "portrait";

  function preload(file: string) {
    const url = artUrl(file);
    if (!url || preloaded.has(file)) return;
    const img = new Image();
    preloaded.set(file, img);
    img.src = url;
  }

  function ready(file: string) {
    preload(file);
    const img = preloaded.get(file);
    return img?.complete && img.naturalWidth ? img.src : undefined;
  }

  const panelBackground = () => {
    const file = street(orientation(), 0);
    const url = artUrl(file);
    dialog.style.setProperty(
      "--commute-panel-art",
      url ? `url("${url}")` : "none",
    );
    preload(file);
  };
  const preloadScenery = () => {
    const layout = orientation();
    for (let phase = 0; phase < 4; phase++) preload(street(layout, phase));
    preload(gate(layout));
    panelBackground();
  };
  preloadScenery();
  landscape.addEventListener("change", preloadScenery);
  if (!careerPawn)
    for (const pose of ["run_a", "run_b", "stun"])
      preload(runner(gender, pose));
  for (const variant of Object.values(obstacles).flat())
    preload(`npc/commute_${variant}.webp`);
  for (const name of [
    "impact_flash",
    "stun_stars",
    "sparkle_plus",
    "check_badge",
    "confetti",
  ])
    preload(effect(name));

  function attach(road: HTMLElement) {
    const layers = document.createElement("div");
    layers.className = "commute-scenery";
    const streetImage = document.createElement("img");
    streetImage.className = "commute-street";
    const gateImage = document.createElement("img");
    gateImage.className = "commute-gate";
    streetImage.alt = gateImage.alt = "";
    layers.append(streetImage, gateImage);
    const actors = document.createElement("div");
    actors.className = "commute-actors";
    const player = careerPawn
      ? createToken("player", 386, 394)
      : gender === "boy"
        ? createToken("player", 568, 580)
        : createToken("player", 590, 602);
    player.node.toggleAttribute("data-job-art", !!careerPawn);
    const tokens = new Map<number, Token>();
    const fx = document.createElement("div");
    fx.className = "commute-fx";
    function createEffect(name: string) {
      const img = document.createElement("img");
      img.className = `commute-${name.replaceAll("_", "-")}`;
      img.alt = "";
      fx.append(img);
      return img;
    }

    const stars = createEffect("stun_stars");
    const impact = createEffect("impact_flash");
    const badge = createEffect("check_badge");
    const confetti = createEffect("confetti");
    const sparkles: { img: HTMLImageElement; since: number }[] = [];
    actors.append(player.node);
    road.append(layers, actors, fx);

    let projection: ReturnType<typeof commuteProjection>;
    let layout: Orientation;
    let previous: Run | undefined;
    let artRoad = false;

    function measure() {
      layout = orientation();
      projection = commuteProjection(
        layout,
        road.clientWidth,
        road.clientHeight,
      );
    }

    function show(img: HTMLImageElement, url?: string) {
      if (url && img.src !== url) img.src = url;
      img.hidden = !url;
    }

    function placeToken(
      token: Token,
      lane: number,
      position: number,
      imageUrl: string | undefined,
      heightFactor = 1,
    ) {
      const url = artRoad ? imageUrl : undefined;
      const { width, height, playerHeight } = projection;
      const point = projection.point(lane, position);
      place(
        token.node,
        artRoad
          ? point
          : {
              x: ((lane + 0.5) * width) / rules.lanes,
              y: position * height,
              scale: 1,
            },
        playerHeight * point.scale * heightFactor,
      );
      token.node.toggleAttribute("data-art", !!url);
      token.node.style.zIndex = String(Math.round(position * 100));
      show(token.art, url);
      return point;
    }

    function showEffect(
      img: HTMLImageElement,
      name: string,
      active: boolean,
      point: Point,
      size: number,
    ) {
      show(img, active ? ready(effect(name)) : undefined);
      if (!img.hidden) place(img, point, size);
    }

    // A spawn contributes its first movement tick immediately. Recover its tick
    // from position so the sprite stays attached across the simulation's copies.
    const spawnTick = ({ elapsed }: Run, { type, position }: Obstacle) =>
      Math.round(
        elapsed / rules.tickMs -
          (position * 1000) / (rules[type].speed * rules.tickMs),
      ) + 1;

    function render(run: Run) {
      measure();
      const phase = reduced.matches ? 0 : Math.floor(run.elapsed / 75) % 4;
      const base = ready(street(layout, 0));
      artRoad = !!base;
      show(streetImage, base && (ready(street(layout, phase)) ?? base));
      const active = new Set<number>();
      for (const obstacle of run.obstacles) {
        const { lane, position, type } = obstacle;
        const tick = spawnTick(run, obstacle);
        active.add(tick);
        let token = tokens.get(tick);
        if (!token) {
          token =
            type === "walker"
              ? createToken(type, 628, 640)
              : createToken(type, 613, 625);
          tokens.set(tick, token);
          actors.append(token.node);
        }
        placeToken(
          token,
          lane,
          position,
          ready(commuteObstacleArt(type, lane, tick)),
          type === "walker" ? 0.93 : 0.9,
        );
      }
      for (const [tick, token] of tokens) {
        if (active.has(tick)) continue;
        token.node.remove();
        tokens.delete(tick);
      }

      if (previous && run.elapsed > previous.elapsed) {
        for (const obstacle of previous.obstacles) {
          if (active.has(spawnTick(previous, obstacle))) continue;
          const { lane, position, type } = obstacle;
          const distancePerMs = rules[type].speed / 1000;
          const exitTime =
            previous.elapsed +
            Math.ceil((1 - position) / (distancePerMs * rules.tickMs) - 1e-9) *
              rules.tickMs;
          const collisionTime = run.stunUntil - rules.stunMs;
          const crossesAt =
            previous.elapsed +
            Math.ceil(
              (rules.playerPosition - position) /
                (distancePerMs * rules.tickMs) -
                1e-9,
            ) *
              rules.tickMs;
          const hit =
            run.stunUntil !== previous.stunUntil &&
            lane === run.lane &&
            position < rules.playerPosition &&
            collisionTime === crossesAt;
          if (!hit && exitTime <= run.elapsed && run.elapsed - exitTime < 700) {
            sparkles.push({
              img: createEffect("sparkle_plus"),
              since: exitTime,
            });
          }
        }
      }
      previous = run;

      const stunned = run.elapsed < run.stunUntil;
      player.node.dataset.stunned = String(stunned);
      player.node.dataset.safe = String(run.elapsed < run.safeUntil);
      const point = placeToken(
        player,
        run.lane,
        rules.playerPosition,
        careerPawn ??
          ready(runner(gender, stunned ? "stun" : runPose(run.elapsed))),
      );
      const size = projection.playerHeight;
      showEffect(
        stars,
        "stun_stars",
        stunned,
        { ...point, y: point.y - size },
        size * 0.2,
      );
      showEffect(
        impact,
        "impact_flash",
        stunned && run.elapsed < run.stunUntil - rules.stunMs + 300,
        { ...point, y: point.y - size * 0.5 },
        size * 0.7,
      );
      while (sparkles[0] && run.elapsed - sparkles[0].since >= 700) {
        sparkles.shift()!.img.remove();
      }
      if (sparkles.length) {
        const runnerHeight = (player.art.hidden ? player.node : player.art)
          .offsetHeight;
        const runnerX = player.node.offsetLeft;
        const runnerY = player.node.offsetTop;
        const inward = runnerX > projection.width / 2 ? -1 : 1;
        const sparkleSize = size * 0.23;
        const edge = sparkleSize;
        for (const [index, sparkle] of sparkles.entries()) {
          const age = run.elapsed - sparkle.since;
          const x = runnerX + inward * (runnerHeight * 0.28 + index * edge);
          const y =
            runnerY - runnerHeight * 0.83 - (reduced.matches ? 0 : age * 0.075);
          sparkle.img.style.opacity = String(1 - age / 700);
          showEffect(
            sparkle.img,
            "sparkle_plus",
            true,
            {
              ...point,
              x: Math.max(edge, Math.min(projection.width - edge, x)),
              y: Math.max(edge, y),
            },
            sparkleSize,
          );
        }
      }
    }

    function finish(run: Run, elapsed: number) {
      measure();
      if (!road.hasAttribute("data-finishing")) {
        road.dataset.finishing = "";
        for (const token of tokens.values()) token.node.remove();
        tokens.clear();
        for (const { img } of sparkles.splice(0)) img.remove();
        stars.hidden = impact.hidden = true;
        player.node.dataset.stunned = player.node.dataset.safe = "false";
      }
      const scenery = ready(gate(layout));
      artRoad ||= !!scenery;
      show(gateImage, scenery);
      const travel = reduced.matches ? 1 : Math.min(1, elapsed / 1500);
      gateImage.style.opacity = String(
        reduced.matches ? 1 : Math.min(1, elapsed / 550),
      );
      const start = projection.point(run.lane, rules.playerPosition);
      // Anchor the destination to the middle doorway in each company backdrop.
      const destination = {
        x: projection.width * 0.5,
        y: projection.height * (layout === "portrait" ? 0.39 : 0.64),
        scale: 0.24,
      };
      const point = {
        x: start.x + (destination.x - start.x) * travel,
        y: start.y + (destination.y - start.y) * travel,
        scale: 1 + (destination.scale - 1) * travel,
      };
      placeToken(
        player,
        run.lane,
        rules.playerPosition,
        careerPawn ?? ready(runner(gender, runPose(elapsed))),
      );
      place(player.node, point, projection.playerHeight * point.scale);
      const arrived = travel >= 1;
      showEffect(
        badge,
        "check_badge",
        arrived,
        { ...destination, x: destination.x + 60, y: destination.y - 35 },
        54,
      );
      showEffect(
        confetti,
        "confetti",
        arrived,
        { ...destination, y: destination.y - projection.playerHeight * 0.58 },
        projection.playerHeight * 0.64,
      );
    }

    return { render, finish };
  }

  return {
    attach,
    dispose: () => landscape.removeEventListener("change", preloadScenery),
  };
}
