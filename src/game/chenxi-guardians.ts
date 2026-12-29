import { captureRate } from "./beast-capture";
import { isBeastId } from "../data/beasts";
import {
  releaseStation,
  stationedBeast,
  withDistricts,
} from "./chenxi-stations";
import { type BeastId } from "../data/beasts";
import { districtAt } from "../data/chenxi-board";
import { chenxiLots } from "../data/chenxi-lots";
import { districtGuardians } from "../data/chenxi-guardians";
import { wildBeastEnemy, wildBeastLevel, type Outcome } from "./battle";
import { getParty, grantBeast } from "./beast-party";
import type { Save } from "./saves";

export function guardianChallengeDue(save: Save, tile: number) {
  const { chenxi } = save;
  return (
    chenxi.story.awakened &&
    districtAt(tile) !== undefined &&
    !chenxi.districts[tile] &&
    !chenxi.clearedGuardians.includes(tile) &&
    getParty(chenxi).length > 0
  );
}

export type GuardianSpec = { species: BeastId; level: number };

export function guardianEnemy({ species, level }: GuardianSpec) {
  return wildBeastEnemy(species, level, true);
}

export function rollGuardian(save: Save, tile: number, random = Math.random) {
  const district = districtAt(tile);
  if (!district) return null;
  const pool = districtGuardians[district.name];
  const species = pool[Math.floor(random() * pool.length)];
  return guardianEnemy({ species, level: wildBeastLevel(save.turn, random) });
}

export function captureGuardian(
  save: Save,
  tile: number,
  guardian: GuardianSpec,
  outcome: Outcome | undefined,
  random = Math.random,
) {
  if (outcome !== "win" || save.chenxi.clearedGuardians.includes(tile))
    return null;

  const cleared = {
    ...save,
    chenxi: {
      ...save.chenxi,
      clearedGuardians: [...save.chenxi.clearedGuardians, tile],
    },
  };
  const capture =
    random() < captureRate(save)
      ? grantBeast(cleared, guardian.species, guardian.level)
      : null;
  return { save: capture?.save ?? cleared, capture };
}

export function shadowGuardian(save: Save, tile: number) {
  const station = stationedBeast(save, tile);
  if (
    station?.owner !== "shadow" ||
    !save.chenxi.story.awakened ||
    !getParty(save.chenxi).length ||
    !isBeastId(station.species)
  )
    return null;
  return { ...station, species: station.species };
}

export function captureShadowGuardian(
  save: Save,
  tile: number,
  outcome: Outcome | undefined,
) {
  const station = shadowGuardian(save, tile);
  if (!station || outcome !== "win") return null;
  const released = releaseStation(save, tile, false);
  const acquired = withDistricts(released, {
    ...released.chenxi.districts,
    [tile]: { ...released.chenxi.districts[tile], owner: "player" },
  });
  return grantBeast(acquired, station.species, station.level, station.xp);
}

export function occupyGuardianProperty(save: Save, tile: number): Save {
  const district = districtAt(tile);
  if (
    !district ||
    save.chenxi.districts[tile] ||
    !save.chenxi.clearedGuardians.includes(tile)
  )
    return save;
  return withDistricts(save, {
    ...save.chenxi.districts,
    [tile]: {
      owner: "player",
      level: chenxiLots.occupyLevel,
      invested: district.price,
    },
  });
}
