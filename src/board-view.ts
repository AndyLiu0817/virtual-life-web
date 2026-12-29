import {
  isFloatJob,
  jobArt,
  preloadJobArt,
  preloadJobMotion,
  type JobWalkFrames,
  walkFrameWidths,
} from "./chenxi-job-art";
import { houseArt, preloadHouses } from "./chenxi-house-art";
import { decodeImage } from "./image-decode";
import { ensureJobPawnReady, jobPawnReady } from "./chenxi-idle-preload";
import "./chenxi-job-motion.css";
import { beastStats, isBeastId } from "./data/beasts";
import { districtArtOwner, tileArtName } from "./board-tile-art";
import { districtOwnerName } from "./game/chenxi";
import type { Save } from "./game/saves";
import { chenxiRoutes, districtAt } from "./data/chenxi-board";
import { paverClearance } from "./board-clearance";
import { debugGrid, measureTrack, tileArtSize } from "./board-track";
import type { BoardLayout, Orientation } from "./data/board-layout";
import type { BoardPresentation } from "./data/school-board";
import { chenxiTileLabels, tileLabels, type TileKind } from "./data/junior";

const sprites = import.meta.glob<string>(
  "./board-art/{*-clay,chenxi/*-clay,chenxi/shadow/*,chenxi/shadow/walk/*,boy-{stand,win},girl-{stand,win},walk-junior/*,high/*,high/walk/*,university/*,university/walk/*}.webp",
  {
    eager: true,
    query: "?url",
    import: "default",
  },
);
const sprite = (name: string) => sprites[`./board-art/${name}.webp`];

const walkFrames = 8;
const walkSets = ["front", "back"] as const;
type WalkSet = (typeof walkSets)[number];
export type StillPose = "stand" | "win";
type Pose = StillPose | `${WalkSet}-${number}`;
type Point = { x: number; y: number };
type PawnUrls = Record<StillPose, string | undefined> & {
  walk: Record<WalkSet, (string | undefined)[]>;
};

function pawnUrls(still: string, walk: string): PawnUrls {
  return {
    stand: sprite(`${still}-stand`),
    win: sprite(`${still}-win`),
    walk: {
      front: Array.from({ length: walkFrames }, (_, i) =>
        sprite(`${walk}-front-${i + 1}`),
      ),
      back: Array.from({ length: walkFrames }, (_, i) =>
        sprite(`${walk}-back-${i + 1}`),
      ),
    },
  };
}

function pawnStep(start: Point, end: Point, progress: number) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const set: WalkSet = dy > 0 ? "front" : "back";
  const mirrored = set === "front" ? dx < 0 : dx > 0;
  const frame = Math.min(walkFrames, Math.floor(progress * walkFrames) + 1);
  return {
    point: { x: start.x + dx * progress, y: start.y + dy * progress },
    pose: `${set}-${frame}` as const,
    walkFacing: mirrored ? -1 : 1,
    // The idle and victory art faces left in its source image.
    facing: dx < 0 ? 1 : -1,
  };
}
const claySides = {
  start: "#af8727",
  event: "#3293a1",
  story: "#d9893b",
  game: "#55947b",
  club: "#3293a1",
  quiz: "#af8727",
  contest: "#af5e2e",
  love: "#af5857",
  shop: "#7a4e8e",
  fork: "#a59e97",
  job: "#8d6158",
  district: "#55755b",
  card: "#70618a",
  battle: "#a25748",
  metro: "#426f8a",
} satisfies Record<TileKind, string>;

export async function preloadSchool(
  board: BoardPresentation,
  gender: "boy" | "girl",
  progress: (done: number, total: number) => void,
  intro?: string,
  jobName?: string,
) {
  const keys = [
    `${board.pawnFolder}${gender}-stand`,
    `${board.pawnFolder}${gender}-win`,
    ...walkSets.flatMap((set) =>
      Array.from(
        { length: walkFrames },
        (_, i) => `${board.walkFolder}${gender}-${set}-${i + 1}`,
      ),
    ),
  ];
  const urls = [
    ...Object.values(board.maps),
    ...keys.map(sprite),
    ...(board.stage === "chenxi"
      ? Object.entries(sprites)
          .filter(([path]) => path.startsWith("./board-art/chenxi/"))
          .map(([, url]) => url)
      : []),
    ...(intro ? [intro] : []),
  ];
  const careerArts = (["pawn", "portrait"] as const).filter(
    (kind) =>
      board.stage === "chenxi" &&
      jobName &&
      !jobArt(jobName, gender, kind).fallback,
  );
  const optional =
    board.stage === "chenxi"
      ? [
          preloadHouses(),
          ...(jobName ? [preloadJobMotion(jobName, gender)] : []),
        ]
      : [];
  const total = urls.length + careerArts.length + optional.length;
  let done = 0;
  progress(done, total);
  const results = await Promise.allSettled([
    ...optional.map(async (ready) => {
      await ready;
      progress(++done, total);
    }),
    ...urls.map(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      progress(++done, total);
    }),
    ...careerArts.map(async (kind) => {
      await preloadJobArt(jobName!, gender, kind);
      progress(++done, total);
    }),
  ]);
  if (results.some(({ status }) => status === "rejected"))
    throw new Error("部分素材載入失敗。");
}

export function boardView(
  svg: SVGSVGElement,
  layout: BoardLayout,
  orientation: Orientation,
  board: BoardPresentation,
  gender: "boy" | "girl",
  debug: boolean,
  mapArt: string,
  follow: (point: { x: number; y: number }) => void,
) {
  const {
    centers,
    body,
    footprint,
    depth: thickness,
    faceWidth,
    faceHeight,
    tileTop,
  } = measureTrack(layout);
  const pawnWidth = (layout.pawnHeight * 116) / 197;
  const walkHeight = layout.pawnHeight * 1.08;
  const walkWidth = (walkHeight * 104) / 192;
  const walkAspect = (href: string | undefined) =>
    (href && walkFrameWidths.get(href)) || 104;
  const pawnLabel = gender === "boy" ? "男主角棋子" : "女主角棋子";
  const { tiles } = board;
  const labels =
    board.stage === "chenxi"
      ? { ...tileLabels, ...chenxiTileLabels }
      : { ...chenxiTileLabels, ...tileLabels };
  const objects =
    mapArt === board.maps[orientation] ? board.scenery[orientation] : [];
  const scenery = objects.map((object, id) => {
    const [x, y] = object.anchor;
    return { ...object, id, x, y };
  });
  const layers = scenery.map(({ id, name, y }) => ({
    y,
    markup: `<g class="board-scenery" data-scenery="${id}" data-name="${name}" data-depth="${y}" aria-hidden="true">
      <use href="#scene-art" clip-path="url(#scenery-clip-${id})"/>
    </g>`,
  }));
  // Rounded corners are baked into the faces, avoiding a per-image SVG clip.
  // Story tiles overlay a feathered, enlarged crop of the existing postcard
  // in tile coordinates so the footprint and projection stay the same.
  for (const [id, center] of centers.entries()) {
    const { kind } = tiles[id];
    layers.push({
      y: center.y,
      markup: `<g class="board-tile" data-depth="${center.y}" data-kind="${kind}" data-tile="${id}" role="img" aria-label="${labels[kind]}">
        <g transform="translate(${center.x} ${center.y})">
          <use href="#clay-footprint" class="paver-shadow" transform="translate(0 ${thickness})"/>
          <use href="#clay-body" fill="${claySides[kind]}"/>
          <use href="#clay-body" fill="url(#clay-side-light)"/>
        </g>
        <image class="paver-top" href="${sprite(tileArtName(board.stage, kind))}" x="${-tileArtSize / 2}" y="${-tileArtSize / 2}" width="${tileArtSize}" height="${tileArtSize}" preserveAspectRatio="none" transform="${tileTop(center)}"/>
        ${
          kind === "story"
            ? `<svg class="story-tile-postcard" x="-123" y="-116" width="246" height="224" viewBox="23 29 226 204" transform="${tileTop(center)}" aria-hidden="true">
          <image href="${sprite(tileArtName(board.stage, "story"))}" width="272" height="272" mask="url(#story-postcard-mask)"/>
        </svg>`
            : ""
        }
      </g>`,
    });
  }
  svg.setAttribute("viewBox", `0 0 ${layout.width} ${layout.height}`);
  const city = board.stage === "chenxi";
  const playerUrls = pawnUrls(
    `${board.pawnFolder}${gender}`,
    `${board.walkFolder}${gender}`,
  );
  const shadowUrls = city
    ? pawnUrls("chenxi/shadow/shadow", "chenxi/shadow/walk/shadow")
    : undefined;

  const houseDepths = new Map<number, { y: number }>(
    city
      ? centers.flatMap(({ y }, id) =>
          tiles[id].kind === "district" ? [[id, { y }] as const] : [],
        )
      : [],
  );

  function pawnMasks(id: string) {
    function houseCovers(color: "black" | "white") {
      return [...houseDepths.keys()]
        .map(
          (id) =>
            `<use data-house-cover="${id}" href="#district-house-${id}" filter="url(#house-mask-${color})" visibility="hidden"/>`,
        )
        .join("");
    }
    const occlusion = city ? "mask" : "clipPath";
    const occlusionUnits = city
      ? `maskUnits="userSpaceOnUse" x="0" y="0" width="${layout.width}" height="${layout.height}"`
      : 'clipPathUnits="userSpaceOnUse"';
    return `
      <mask id="${id}-visible" maskUnits="userSpaceOnUse" x="0" y="0" width="${layout.width}" height="${layout.height}">
        <rect width="${layout.width}" height="${layout.height}" fill="white"/>
        ${scenery
          .map(
            ({ id: sceneryId }) =>
              `<use data-pawn-cover="${sceneryId}" href="#scenery-outline-${sceneryId}" fill="black" visibility="hidden"/>`,
          )
          .join("")}
        ${houseCovers("black")}
      </mask>
      <${occlusion} id="${id}-occlusion" ${occlusionUnits}>
        ${scenery
          .map(
            ({ id: sceneryId }) =>
              `<use data-mask-depth="${sceneryId}" href="#scenery-outline-${sceneryId}" fill="white" visibility="hidden"/>`,
          )
          .join("")}
        ${houseCovers("white")}
      </${occlusion}>
    `;
  }

  function pawnMarkup(id: "pawn" | "rival", urls: PawnUrls) {
    function image(
      pose: Pose,
      url: string | undefined,
      width: number,
      height: number,
      y: number,
    ) {
      return `<image id="${id}-pose-${pose}" data-pose="${pose}" ${url ? `href="${url}"` : ""} x="${-width / 2}" y="${y}" width="${width}" height="${height}" visibility="hidden"/>`;
    }
    return `
      <g data-pawn-layer="${id}">
        <g mask="url(#${id}-visible)">
          <g class="board-${id}" role="img"${id === "rival" ? ' aria-label="影"' : ""}>
            <ellipse class="pawn-shadow" rx="${pawnWidth * 0.37}" ry="${pawnWidth * 0.12}" opacity=".65"/>
            <g class="pawn-art">
            ${(["stand", "win"] as const)
              .map((pose) => {
                const junior = board.stage === "junior";
                const height =
                  junior && pose === "win" && gender === "boy"
                    ? (layout.pawnHeight * 167) / 197
                    : layout.pawnHeight;
                const sole =
                  gender === "girl" ? 188 : pose === "win" ? 167 : 192;
                const y = junior ? -(layout.pawnHeight * sole) / 197 : -height;
                return image(pose, urls[pose], pawnWidth, height, y);
              })
              .join("")}
            ${walkSets
              .flatMap((set) =>
                urls.walk[set].map((url, index) =>
                  image(
                    `${set}-${index + 1}`,
                    url,
                    walkWidth,
                    walkHeight,
                    -walkHeight,
                  ),
                ),
              )
              .join("")}
            </g>
          </g>
        </g>
        <g ${city ? "mask" : "clip-path"}="url(#${id}-occlusion)" aria-hidden="true">
          <g class="pawn-silhouette-position"><g class="pawn-art"><use class="pawn-silhouette" filter="url(#pawn-silhouette-ink)"/></g></g>
        </g>
      </g>`;
  }

  svg.innerHTML = `
    <defs>
      <mask id="story-postcard-mask" maskUnits="userSpaceOnUse" x="23" y="29" width="226" height="204">
        <rect x="28" y="34" width="216" height="194" rx="20" fill="white" filter="url(#story-postcard-feather)"/>
      </mask>
      <filter id="story-postcard-feather"><feGaussianBlur stdDeviation="3"/></filter>
      <path id="clay-body" d="${body}"/>
      <path id="clay-footprint" d="${footprint}"/>
      <linearGradient id="clay-side-light" x2="100%" y2="56%">
        <stop stop-color="#fff2d2" stop-opacity=".12"/>
        <stop offset=".49" stop-color="#fff2d2" stop-opacity=".04"/>
        <stop offset=".52" stop-color="#352122" stop-opacity=".07"/>
        <stop offset="1" stop-color="#352122" stop-opacity=".15"/>
      </linearGradient>
      <image id="scene-art" href="${mapArt}" width="${layout.width}" height="${layout.height}" preserveAspectRatio="none"/>
      ${scenery
        .map(
          ({
            id,
            outline,
          }) => `<polygon id="scenery-outline-${id}" points="${outline}"/>
        <clipPath id="scenery-clip-${id}"><use href="#scenery-outline-${id}"/></clipPath>`,
        )
        .join("")}
      <mask id="scenery-ground" maskContentUnits="objectBoundingBox" mask-type="luminance">
        <rect width="1" height="1" fill="white"/>
        <g transform="scale(${1 / layout.width} ${1 / layout.height})">
          ${scenery
            .map(
              ({ id }) =>
                `<use href="#scenery-outline-${id}" fill="black" stroke="white" stroke-width="2"/>`,
            )
            .join("")}
        </g>
      </mask>
      <filter id="pawn-silhouette-ink" color-interpolation-filters="sRGB" x="-15%" y="-15%" width="130%" height="130%">
        <feGaussianBlur in="SourceAlpha" stdDeviation=".36" result="soft-alpha"/>
        <feFlood flood-color="#d3f4fa" flood-opacity=".46" result="ink"/>
        <feComposite in="ink" in2="soft-alpha" operator="in"/>
      </filter>
      ${
        city
          ? `<filter id="pawn-job-silhouette-ink" color-interpolation-filters="sRGB" x="-15%" y="-15%" width="130%" height="130%">
        <feComponentTransfer in="SourceAlpha">
          <feFuncA type="linear" slope="5" intercept="-3"/>
        </feComponentTransfer>
        <feGaussianBlur stdDeviation=".36" result="opaque-alpha"/>
        <feFlood flood-color="#d3f4fa" flood-opacity=".46" result="ink"/>
        <feComposite in="ink" in2="opaque-alpha" operator="in"/>
      </filter>`
          : ""
      }
      <radialGradient id="pawn-float-glow"><stop stop-color="#e4ffff" stop-opacity=".8"/><stop offset="1" stop-color="#b8ecff" stop-opacity="0"/></radialGradient>
      ${
        city
          ? ["black", "white"]
              .map(
                (
                  color,
                ) => `<filter id="house-mask-${color}" color-interpolation-filters="sRGB">
        <feFlood flood-color="${color}" result="ink"/>
        <feComposite in="ink" in2="SourceAlpha" operator="in"/>
      </filter>`,
              )
              .join("")
          : ""
      }
      ${pawnMasks("pawn")}
      ${city ? pawnMasks("rival") : ""}
    </defs>
    <g class="board-depth">
    ${layers
      .sort((a, b) => a.y - b.y)
      .map(({ markup }) => markup)
      .join("")}
    </g>
    ${pawnMarkup("pawn", playerUrls)}
    ${city ? pawnMarkup("rival", shadowUrls!) : ""}
    ${
      debug
        ? `<g class="path-debug" aria-hidden="true">
      ${debugGrid(layout, board.stage === "chenxi" ? chenxiRoutes : undefined)}
      ${layout.road?.outlines.map((polygon) => `<polygon class="road-outline" points="${polygon.join(" ")}"/>`).join("") ?? ""}
      ${layout.road?.obstacles?.map((polygon) => `<polygon class="scenery-outline" points="${polygon.join(" ")}"/>`).join("") ?? ""}
      ${paverClearance(layout)
        .map(
          ({ id, polygon, onRoad, hitsScenery }) =>
            `<polygon class="paver-clearance" data-clearance-tile="${id}" data-overlap="${hitsScenery}" data-on-road="${onRoad}" points="${polygon.join(" ")}"><title>${id}・${hitsScenery ? "方磚壓到景物" : onRoad ? "中心位於跑道內" : "中心在跑道外"}</title></polygon>`,
        )
        .join("")}
      ${centers.map(({ x, y }, id) => `<circle cx="${x}" cy="${y}" r="2.5"/><text x="${x}" y="${y - 5}">${id}</text>`).join("")}
    </g>
    <g class="scenery-debug" aria-hidden="true">
      ${scenery
        .map(
          ({
            name,
            x,
            y,
          }) => `<g class="scenery-anchor" transform="translate(${x} ${y})">
        <circle r="4"/><text y="-8">${name}</text>
      </g>`,
        )
        .join("")}
    </g>`
        : ""
    }
  `;
  function bindPawn(id: "pawn" | "rival") {
    const layer = svg.querySelector<SVGGElement>(`[data-pawn-layer="${id}"]`)!;
    const group = layer.querySelector<SVGGElement>(`.board-${id}`)!;
    const shadow = group.querySelector("ellipse")!;
    const silhouette = layer.querySelector<SVGUseElement>(".pawn-silhouette")!;
    const silhouettePosition = silhouette.closest(".pawn-silhouette-position")!;
    const sceneryCovers = scenery.map((depth) => ({
      depth,
      cover: svg.querySelector<SVGUseElement>(
        `#${id}-visible [data-pawn-cover="${depth.id}"]`,
      )!,
      silhouetteClip: svg.querySelector<SVGUseElement>(
        `#${id}-occlusion [data-mask-depth="${depth.id}"]`,
      )!,
    }));
    const covers = [
      ...sceneryCovers,
      ...[...houseDepths].map(([houseId, depth]) => ({
        depth,
        cover: svg.querySelector<SVGUseElement>(
          `#${id}-visible [data-house-cover="${houseId}"]`,
        )!,
        silhouetteClip: svg.querySelector<SVGUseElement>(
          `#${id}-occlusion [data-house-cover="${houseId}"]`,
        )!,
      })),
    ];
    const poses = new Map(
      [...group.querySelectorAll<SVGImageElement>("image[data-pose]")].map(
        (image) => [image.dataset.pose, image],
      ),
    );
    let visible: SVGImageElement | undefined;
    let pawnY: number | undefined;

    function syncCovers() {
      if (pawnY === undefined) return;
      // Only scenery and buildings in front can mask the pawn.
      for (const { depth, cover, silhouetteClip } of covers) {
        const visibility = depth.y > pawnY + 0.5 ? "visible" : "hidden";
        if (cover.getAttribute("visibility") !== visibility) {
          cover.setAttribute("visibility", visibility);
          silhouetteClip.setAttribute("visibility", visibility);
        }
      }
    }

    function draw(
      { x, y }: Point,
      pose: Pose,
      facing: number,
      lift = 0,
      tilt = 0,
    ) {
      const requested = poses.get(pose);
      const idle = poses.get("stand");
      const image = requested?.hasAttribute("href")
        ? requested
        : idle?.hasAttribute("href")
          ? idle
          : undefined;
      if (visible !== image) {
        visible?.setAttribute("visibility", "hidden");
        image?.setAttribute("visibility", "visible");
        visible = image;
        if (image) silhouette.setAttribute("href", `#${image.id}`);
        else silhouette.removeAttribute("href");
      }
      const transform = `translate(${x} ${y})`;
      group.setAttribute("transform", transform);
      pawnY = y;
      syncCovers();
      silhouettePosition.setAttribute("transform", transform);
      const flip = lift
        ? `translate(0 ${-lift}) rotate(${tilt}) scale(${facing} 1)`
        : `scale(${facing} 1)`;
      if (image && image.getAttribute("transform") !== flip)
        image.setAttribute("transform", flip);
      shadow.setAttribute("visibility", image ? "visible" : "hidden");
    }

    return { layer, group, poses, draw, silhouette, syncCovers };
  }

  const player = bindPawn("pawn");
  const rival = city ? bindPawn("rival") : undefined;
  rival?.layer.remove();
  let rivalLocation: Point | undefined;
  let rivalFacing = 1;
  let rivalMotion: { from: number; to: number; progress: number } | undefined;
  let rivalPose: StillPose = "stand";
  const pawn = player.group;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let playerJobUrl: string | undefined;
  let currentJob: string | undefined;
  let jobChange = 0;
  let motionMode: "still" | "walk" | "float" = "still";

  function updateJobPoses(url?: string, walk?: JobWalkFrames, back?: string) {
    player.silhouette.setAttribute(
      "filter",
      url && !walk
        ? "url(#pawn-job-silhouette-ink)"
        : "url(#pawn-silhouette-ink)",
    );
    for (const [pose, image] of player.poses) {
      if (pose === "stand" || pose === "win") {
        image.setAttribute("href", url ?? playerUrls[pose]!);
      } else {
        const [direction, frame] = pose!.split("-") as [WalkSet, string];
        const index = Number(frame) - 1;
        const href =
          walk?.[direction][index] ??
          (direction === "back" ? back : undefined) ??
          url ??
          playerUrls.walk[direction][index];
        if (href) image.setAttribute("href", href);
        else image.removeAttribute("href");
        const staticPawn = url && !walk;
        // 較寬的走路畫布（例如打工族、保全 144×192）依原圖比例決定寬度，高度不變、水平置中。
        const width = staticPawn
          ? pawnWidth
          : (walkHeight * walkAspect(href)) / 192;
        const height = staticPawn ? layout.pawnHeight : walkHeight;
        image.setAttribute("x", String(-width / 2));
        image.setAttribute("y", String(-height));
        image.setAttribute("width", String(width));
        image.setAttribute("height", String(height));
      }
    }
  }

  function setPlayerJob(job: string) {
    if (!city || job === currentJob) return;
    currentJob = job;
    const change = ++jobChange;
    const apply = () => {
      if (change !== jobChange) return;
      const art = jobArt(job, gender, "pawn");
      const url = art.fallback ? undefined : art.url;
      playerJobUrl = url;
      motionMode = url && isFloatJob(job) ? "float" : "still";
      player.layer.dataset.jobMotion = motionMode;
      player.group.querySelector(".pawn-float-fx")?.remove();
      player.layer.style.setProperty(
        "--float-lift",
        `${layout.pawnHeight * 0.025}px`,
      );
      player.layer.style.setProperty("--orbit-x", `${pawnWidth * 0.65}px`);
      player.layer.style.setProperty(
        "--orbit-y",
        `${layout.pawnHeight * 0.18}px`,
      );
      updateJobPoses(url);
      if (!url) return;
      void decodeImage(url).then((image) => {
        if (change !== jobChange || image) return;
        playerJobUrl = undefined;
        motionMode = "still";
        player.layer.dataset.jobMotion = motionMode;
        player.group.querySelector(".pawn-float-fx")?.remove();
        updateJobPoses();
      });
      void preloadJobMotion(job, gender).then((motion) => {
        if (change !== jobChange || !playerJobUrl || !player.layer.isConnected)
          return;
        if (motion.walk) motionMode = "walk";
        player.layer.dataset.jobMotion = motionMode;
        updateJobPoses(url, motion.walk, motion.back);
        if (motionMode !== "float") return;

        const h = layout.pawnHeight;
        const ring = motion.fx?.find(({ name }) => name === "glow-ring");
        const width = pawnWidth * 1.3;
        const ringMarkup = ring
          ? `<image class="pawn-float-ring" href="${ring.url}" x="${-width / 2}" y="${-width * 0.41}" width="${width}" height="${width * 0.63}"/>`
          : `<ellipse class="pawn-float-ring" rx="${width / 2}" ry="${width * 0.19}" fill="url(#pawn-float-glow)"/>`;
        const objects = (motion.fx ?? []).filter(
          ({ name }) => name !== "glow-ring",
        );
        const orbitMarkup = objects.map(({ url }, index) => {
          const size = h * (0.14 + index * 0.02);
          const angle = (index * 2 * Math.PI) / objects.length;
          const x = Math.cos(angle) * pawnWidth * 0.65;
          const y = Math.sin(angle) * h * 0.18;
          return `<g transform="translate(0 ${-h * 0.52})"><g class="pawn-float-orbit" style="--orbit-time:${6000 + index * 1400}ms;--orbit-delay:-${((6000 + index * 1400) * index) / objects.length}ms;--rest-x:${x}px;--rest-y:${y}px"><image class="pawn-float-object" href="${url}" width="${size}" height="${size}" x="${-size / 2}" y="${-size / 2}"/></g></g>`;
        });
        player.group
          .querySelector(".pawn-art")!
          .insertAdjacentHTML(
            "beforebegin",
            `<g class="pawn-float-fx" aria-hidden="true">${ringMarkup}${orbitMarkup.join("")}</g>`,
          );
      });
    };
    if (jobPawnReady(job, gender)) apply();
    else void ensureJobPawnReady(job, gender).then(apply);
  }

  function rivalPosition(id: number) {
    const center = centers[id];
    return pawn.dataset.tile === String(id)
      ? { x: center.x + pawnWidth * 0.3, y: center.y + faceHeight * 0.3 }
      : center;
  }

  function drawRival(from: number, to: number, progress: number) {
    if (!rival) return;
    const step = pawnStep(rivalPosition(from), rivalPosition(to), progress);
    if (from !== to) rivalFacing = step.facing;
    const walking = progress > 0 && progress < 1;
    rivalMotion = walking ? { from, to, progress } : undefined;
    rivalLocation = step.point;
    rival.draw(
      rivalLocation,
      walking ? step.pose : rivalPose,
      walking ? step.walkFacing : rivalFacing,
    );
  }

  function placeRival(id: number | null, pose: StillPose = "stand") {
    if (!rival) return;
    rivalMotion = undefined;
    rivalPose = pose;
    if (id === null) {
      rivalLocation = undefined;
      rival.layer.remove();
      delete rival.group.dataset.tile;
      return;
    }
    if (!rival.layer.parentNode) player.layer.after(rival.layer);
    rival.group.dataset.tile = String(id);
    rivalLocation = rivalPosition(id);
    rival.draw(rivalLocation, pose, rivalFacing);
  }

  function setRivalAwake(awake: boolean) {
    if (!rival || !shadowUrls || rival.group.dataset.awake === String(awake))
      return;
    rival.group.dataset.awake = String(awake);
    rival.group.setAttribute("aria-label", awake ? "影（覺醒）" : "影");
    for (const pose of ["stand", "win"] as const) {
      const image = rival.poses.get(pose)!;
      const awakenedUrl = awake
        ? sprite(`chenxi/shadow/shadow-awake-${pose}`)
        : undefined;
      const url = awakenedUrl ?? shadowUrls[pose];
      if (url) image.setAttribute("href", url);
      else image.removeAttribute("href");
    }
    if (rivalMotion)
      drawRival(rivalMotion.from, rivalMotion.to, rivalMotion.progress);
    else if (rival.group.dataset.tile !== undefined)
      placeRival(Number(rival.group.dataset.tile), rivalPose);
  }

  function normalized(point: Point) {
    return { x: point.x / layout.width, y: point.y / layout.height };
  }

  function draw(point: Point, pose: Pose, facing: number, progress = 0) {
    const stride =
      playerJobUrl && motionMode === "still" && !reducedMotion.matches
        ? Math.sin(Math.PI * progress)
        : 0;
    player.draw(
      point,
      pose,
      facing,
      stride * layout.pawnHeight * 0.03,
      stride * Math.sin(2 * Math.PI * progress) * facing * 2,
    );
    follow(normalized(point));
  }

  function place(id: number, pose: StillPose, facing: number) {
    draw(centers[id], pose, facing);
    if (pawn.dataset.tile !== String(id)) pawn.dataset.tile = String(id);
    if (rivalMotion)
      drawRival(rivalMotion.from, rivalMotion.to, rivalMotion.progress);
    else if (rival?.group.dataset.tile !== undefined)
      placeRival(Number(rival.group.dataset.tile), rivalPose);
    pawn.setAttribute(
      "aria-label",
      `${pawnLabel}，位於第 ${id + 1} 格${labels[tiles[id].kind]}`,
    );
  }

  const districtTiles =
    board.stage === "chenxi"
      ? Array.from(
          svg.querySelectorAll<SVGGElement>(
            '.board-tile[data-kind="district"]',
          ),
          (tile) => ({
            tile,
            id: Number(tile.dataset.tile),
            top: tile.querySelector(".paver-top")!,
            side: tile.querySelector('use[href="#clay-body"]')!,
            house: undefined as SVGImageElement | undefined,
            signboard: undefined as SVGGElement | undefined,
          }),
        )
      : [];

  return {
    setPlayerJob,
    setDistricts(
      districts: Save["chenxi"]["districts"],
      signboards: Save["chenxi"]["economy"]["signboards"] = {},
    ) {
      for (const entry of districtTiles) {
        const { tile, id, top, side } = entry;
        const property = districts[id];
        const owner = districtArtOwner(property);
        const level = String(property?.level ?? 0);
        const district = districtAt(id);
        const signboard = district ? signboards?.[district.name] : undefined;
        const sign = signboard ? "・招牌店" : "";
        const label = property
          ? `街區・${owner === "mine" ? "我方" : districtOwnerName(property.owner)} ${level} 級${sign}`
          : labels.district;
        if (tile.getAttribute("aria-label") !== label)
          tile.setAttribute("aria-label", label);
        entry.signboard?.remove();
        entry.signboard = undefined;
        if (signboard) {
          const center = centers[id];
          const badge = document.createElementNS(svg.namespaceURI, "g");
          badge.setAttribute("class", "signboard-badge");
          badge.setAttribute("data-depth", String(center.y + 40));
          badge.setAttribute("pointer-events", "none");
          badge.setAttribute(
            "transform",
            `translate(${center.x} ${center.y - 22})`,
          );
          const disc = document.createElementNS(svg.namespaceURI, "circle");
          disc.setAttribute("r", "9");
          disc.setAttribute(
            "fill",
            signboard.owner === "player" ? "#2a4aa8" : "#a6283a",
          );
          disc.setAttribute("stroke", "#fff6d8");
          disc.setAttribute("stroke-width", "1.5");
          const mark = document.createElementNS(svg.namespaceURI, "text");
          mark.setAttribute("text-anchor", "middle");
          mark.setAttribute("y", "4");
          mark.setAttribute("fill", "#fff6d8");
          mark.setAttribute("font-size", "11");
          mark.setAttribute("font-weight", "700");
          mark.textContent = "店";
          badge.append(disc, mark);
          svg.querySelector(".board-depth")!.append(badge);
          entry.signboard = badge as SVGGElement;
        }
        tile.dataset.signboard = signboard ? signboard.owner : "";
        if (tile.dataset.owner === owner && tile.dataset.level === level)
          continue;
        tile.dataset.owner = owner;
        tile.dataset.level = level;
        top.setAttribute(
          "href",
          sprite(tileArtName(board.stage, "district", property)),
        );
        entry.house?.remove();
        entry.house = undefined;
        const art = houseArt(owner, Number(level));
        const center = centers[id];
        const height = art ? layout.pawnHeight * art.heightRatio : 0;
        const depthY = art
          ? center.y + (art.footprint.frontY - art.footprint.y) * height
          : center.y;
        houseDepths.get(id)!.y = depthY;
        if (art) {
          const applyHouse = (
            image: HTMLImageElement,
            ground: HTMLImageElement,
          ) => {
            if (
              !tile.isConnected ||
              tile.dataset.owner !== owner ||
              tile.dataset.level !== level ||
              entry.house
            )
              return;
            const width = (height * image.naturalWidth) / image.naturalHeight;
            const house = document.createElementNS(
              svg.namespaceURI,
              "image",
            ) as SVGImageElement;
            for (const [name, value] of Object.entries({
              id: `district-house-${id}`,
              class: "district-house",
              "data-depth": depthY,
              "data-house-tile": id,
              "aria-hidden": "true",
              "pointer-events": "none",
              href: image.src,
              width,
              height,
              x: center.x - width * art.footprint.x,
              y: center.y - height * art.footprint.y,
            }))
              house.setAttribute(name, String(value));
            const depth = svg.querySelector(".board-depth")!;
            const next = [...depth.children].find(
              (layer) => Number(layer.getAttribute("data-depth")) > depthY,
            );
            depth.insertBefore(house, next ?? null);
            top.setAttribute("href", ground.src);
            entry.house = house;
          };
          void Promise.all([
            decodeImage(art.house),
            decodeImage(art.ground),
          ]).then(([image, ground]) => {
            if (image && ground) applyHouse(image, ground);
          });
        }
        side.setAttribute(
          "fill",
          { none: claySides.district, mine: "#2a4aa8", rival: "#a6283a" }[
            owner
          ],
        );
      }
      player.syncCovers();
      rival?.syncCovers();
    },
    setBeastLots(lots: Save["chenxi"]["economy"]["lots"]) {
      for (const { tile, id } of districtTiles) {
        const lot = lots[id];
        tile.querySelector(".lot-badge")?.remove();
        if (!lot || !isBeastId(lot.species)) {
          delete tile.dataset.lotOwner;
          delete tile.dataset.lotSpecies;
          delete tile.dataset.lotLevel;
          tile.removeAttribute("aria-description");
          continue;
        }
        const { name } = beastStats(lot.species, lot.level);
        tile.setAttribute("aria-description", `駐守：${name} ${lot.level} 級`);
        tile.dataset.lotOwner = lot.owner;
        tile.dataset.lotSpecies = lot.species;
        tile.dataset.lotLevel = String(lot.level);
      }
    },
    place,
    placeRival,
    rivalPoint: () => rivalLocation && normalized(rivalLocation),
    get rivalPose() {
      return rivalPose;
    },
    setRivalAwake,
    drawRival,
    routePlacement(from: number, to: number) {
      const start = centers[from];
      const end = centers[to];
      return {
        x: (100 * end.x) / layout.width,
        y: (100 * end.y) / layout.height,
        angle: (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI,
        faceWidth: (100 * faceWidth) / layout.width,
        lift: (50 * faceHeight) / layout.width,
      };
    },
    step(from: number, to: number, progress: number) {
      const step = pawnStep(centers[from], centers[to], progress);
      draw(step.point, step.pose, step.walkFacing, progress);
      return step.facing;
    },
  };
}
