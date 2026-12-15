import {
  showClosure,
  showFrozen,
  showLost,
  showRentUp,
  showShield,
  pulseShield,
} from "../map-card-fx";
import { mapCardFxArt } from "../map-card-art";
import { ownedTiles } from "../game/map-card-traps";
import {
  cardStatus,
  closedDistrict,
  opposite,
  type CardSide,
} from "../game/map-card-state";
import type { Save } from "../game/saves";

type Handle = { stop(): void; pulse?(): void };
type Mounted = { hosts: SVGGElement[]; handle: Handle };

export function mapStatusPawn(board: Element, side: CardSide) {
  return board.querySelector<SVGGElement>(
    side === "player" ? ".board-pawn" : ".board-rival",
  );
}

export function mapStatusTile(
  board: Element,
  kind: "district" | "lot",
  tile: number,
) {
  return board.querySelector<SVGGElement>(
    `.board-tile[data-kind="${kind}"][data-tile="${tile}"]`,
  );
}

export function createRivalShieldEdge(
  viewport: HTMLElement,
  following: () => boolean,
) {
  const edge = document.createElement("div");
  edge.dataset.rivalShieldEdge = "";
  edge.setAttribute("aria-hidden", "true");
  edge.title = "影有護罩";
  const art = mapCardFxArt("shield_bubble");
  if (art) edge.style.setProperty("--shield-art", `url("${art}")`);
  viewport.append(edge);
  edge.hidden = true;
  let shielded = false;
  let frame: number | undefined;

  function refresh() {
    frame = undefined;
    if (!viewport.isConnected) return;
    const stand =
      shielded && following()
        ? viewport.querySelector('.board-rival image[data-pose="stand"]')
        : null;
    const pawn = stand?.getBoundingClientRect();
    if (!pawn?.width || !pawn.height) {
      edge.hidden = true;
      return;
    }
    const board = viewport.getBoundingClientRect();
    const radius = 18;
    const inset = radius + 8;
    if (
      board.width < inset * 2 ||
      board.height < inset * 2 ||
      (pawn.right > board.left &&
        pawn.left < board.right &&
        pawn.bottom > board.top &&
        pawn.top < board.bottom)
    ) {
      edge.hidden = true;
      return;
    }

    const x = pawn.x + pawn.width / 2 - board.x;
    const y = pawn.y + pawn.height / 2 - board.y;
    const edgeX = Math.max(inset, Math.min(board.width - inset, x));
    const edgeY = Math.max(inset, Math.min(board.height - inset, y));
    edge.style.left = `${edgeX - radius}px`;
    edge.style.top = `${edgeY - radius}px`;
    edge.style.setProperty(
      "--shield-direction",
      `${Math.atan2(y - edgeY, x - edgeX)}rad`,
    );
    edge.hidden = false;
  }

  function schedule() {
    frame ??= requestAnimationFrame(refresh);
  }

  return {
    sync(active: boolean) {
      shielded = active;
      if (!active) edge.hidden = true;
      schedule();
    },
    schedule,
  };
}

export function createMapStatusFx(onRivalShield?: (active: boolean) => void) {
  const effects = new Map<string, Mounted>();
  return {
    sync(save: Save, board: Element) {
      const keep = new Set<string>();
      function mount(key: string, hosts: SVGGElement[], create: () => Handle) {
        if (!hosts.length) return;
        keep.add(key);
        const old = effects.get(key);
        if (
          old?.hosts.length === hosts.length &&
          hosts.every((host, i) => host === old.hosts[i])
        )
          return;
        old?.handle.stop();
        effects.set(key, { hosts, handle: create() });
      }
      for (const side of ["player", "shadow"] as const) {
        const pawn = mapStatusPawn(board, side);
        const status = cardStatus(save, side);
        if (pawn && (side === "player" || save.chenxi.shadow.active)) {
          if (status.shielded)
            mount(`shield-${side}`, [pawn], () => showShield(pawn));
          if (status.frozen)
            mount(`frozen-${side}`, [pawn], () => showFrozen(pawn));
          if (status.lost) mount(`lost-${side}`, [pawn], () => showLost(pawn));
        }
        if (save.chenxi.mapCards.rentUp[side]) {
          const hosts = ownedTiles(save.chenxi.districts, opposite(side))
            .map((tile) => mapStatusTile(board, "district", tile))
            .filter((node) => node !== null);
          mount(`rent-${side}`, hosts, () => showRentUp(hosts));
        }
      }
      for (const tile of Object.keys(save.chenxi.mapCards.closed).map(Number)) {
        const host = mapStatusTile(board, "district", tile);
        if (host && closedDistrict(save, tile))
          mount(`closed-${tile}`, [host], () => showClosure(host));
      }
      for (const [key, effect] of effects) {
        if (keep.has(key)) continue;
        effect.handle.stop();
        effects.delete(key);
      }
      onRivalShield?.(save.chenxi.shadow.active && save.chenxi.shadow.shielded);
    },
    pulse(side: CardSide) {
      const handle = effects.get(`shield-${side}`)?.handle;
      if (handle?.pulse)
        pulseShield({ stop: handle.stop, pulse: handle.pulse });
    },
  };
}
