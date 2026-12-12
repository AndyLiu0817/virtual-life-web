import { beastStats, type BeastId } from "../data/beasts";
import { districtAt } from "../data/chenxi-board";
import { districtGuardians } from "../data/chenxi-guardians";
import { wildBeastLevel, type Outcome } from "./battle";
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
  return { ...beastStats(species, level), species, level };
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
) {
  if (outcome !== "win" || save.chenxi.clearedGuardians.includes(tile))
    return null;

  const granted = grantBeast(save, guardian.species, guardian.level);
  return {
    ...granted,
    save: {
      ...granted.save,
      chenxi: {
        ...granted.save.chenxi,
        clearedGuardians: [...save.chenxi.clearedGuardians, tile],
      },
    },
  };
}
