import {
  showClosure,
  showFrozen,
  showLost,
  showRentUp,
  showShield,
  pulseShield,
} from "../map-card-fx";
import { ownedTiles } from "../game/map-card-traps";
import {
  cardHand,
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

export function createMapStatusFx() {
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
          if (cardHand(save, side).includes("shield"))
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
    },
    pulse(side: CardSide) {
      const handle = effects.get(`shield-${side}`)?.handle;
      if (handle?.pulse)
        pulseShield({ stop: handle.stop, pulse: handle.pulse });
    },
  };
}
