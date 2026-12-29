import {
  chenxiBoard,
  districtAt,
  districtLabel,
  districtTileIds,
  metroStations,
} from "../data/chenxi-board";
import { chenxiMetro } from "../data/chenxi-rival";
import { closedDistrict } from "./map-card-state";
import type { Save } from "./saves";

export type MetroStop = {
  tile: number;
  label: string;
  kind: "station" | "district";
};

export const metroFare = chenxiMetro.fare;

export function metroStops(): MetroStop[] {
  return [
    ...Object.entries(metroStations).map(([tile, name]) => ({
      tile: Number(tile),
      label: name,
      kind: "station" as const,
    })),
    ...districtTileIds.map((tile) => ({
      tile,
      label: districtLabel(tile),
      kind: "district" as const,
    })),
  ];
}

export function isMetroTile(tile: number) {
  return chenxiBoard.tiles[tile]?.kind === "metro";
}

export function metroDestinations(save: Save) {
  if (!isMetroTile(save.boardTile)) return [];
  return metroStops().filter(({ tile }) => {
    if (tile === save.boardTile) return false;
    if (districtAt(tile) && closedDistrict(save, tile)) return false;
    return true;
  });
}

export function metroRideBlock(save: Save, to: number) {
  if (!isMetroTile(save.boardTile)) return "現在不在捷運站";
  if (!metroDestinations(save).some((stop) => stop.tile === to))
    return "這個目的地目前不能前往";
  if (save.cash < metroFare) return `車資不足，需要 ${metroFare} 元`;
  return "";
}

export function rideMetro(save: Save, to: number): Save {
  if (metroRideBlock(save, to)) return save;
  return {
    ...save,
    cash: save.cash - metroFare,
    boardTile: to,
    previousTile: null,
    nextTile: null,
  };
}

export const stationName = (tile: number) =>
  metroStations[tile as keyof typeof metroStations];
