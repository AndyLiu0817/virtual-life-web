import { getParty, withParty } from "./beast-party";
import type { StoredBeast } from "./beast-party-schema";
import { beasts, isBeastId } from "../data/beasts";
import { beastGrowth } from "../data/beast-growth";
import { battleTuning } from "../data/battle-tuning";
import type { Save } from "./saves";

export type ActiveBeast = NonNullable<Save["chenxi"]["beast"]>;
type BeastProgress = { species: string; level: number; xp: number };

export const beastXpRequired = (level: number) =>
  battleTuning.xpPerLevel * level;

export function levelUpBeast<T extends BeastProgress>(
  beast: T,
  levels: number,
  xp = beast.xp,
) {
  const { species, level: fromLevel } = beast;
  const toLevel = Math.min(battleTuning.maxBeastLevel, fromLevel + levels);
  const names = isBeastId(species) ? beasts[species].names : [];
  const evolutions = beastGrowth.evolveLevels.flatMap((level, index) =>
    fromLevel < level && toLevel >= level && names[index + 1]
      ? [{ from: names[index], to: names[index + 1], rank: index + 1, level }]
      : [],
  );
  return {
    beast: {
      ...beast,
      level: toLevel,
      xp: toLevel === battleTuning.maxBeastLevel ? 0 : xp,
    },
    fromLevel,
    toLevel,
    evolutions,
  };
}

export type BeastLevelUp = ReturnType<typeof levelUpBeast<StoredBeast>>;

export function applyBeastXp(beast: ActiveBeast, amount: number) {
  let { level, xp } = beast;
  xp += amount;
  while (level < battleTuning.maxBeastLevel && xp >= beastXpRequired(level)) {
    xp -= beastXpRequired(level);
    level++;
  }
  return levelUpBeast(beast, level - beast.level, xp);
}

// Kept for callers that only need the updated beast.
export const gainBeastXp = (beast: ActiveBeast, amount: number) =>
  applyBeastXp(beast, amount).beast;

export function levelUpCarriedBeasts<T extends BeastProgress>(
  carried: readonly T[],
  crossings = 1,
) {
  return carried.map((beast) =>
    levelUpBeast(beast, crossings * beastGrowth.passStartLevels),
  );
}

export function growStationedBeasts(save: Save, owner: string, crossings = 1) {
  const lots = { ...save.chenxi.economy.lots };
  const stationLevelUps: BeastLevelUp[] = [];
  for (const [tile, lot] of Object.entries(lots)) {
    if (lot.owner !== owner) continue;
    const grown = levelUpBeast(lot, crossings * beastGrowth.passStartLevels);
    lots[Number(tile)] = grown.beast;
    stationLevelUps.push(grown);
  }
  return {
    chenxi: {
      ...save.chenxi,
      economy: { ...save.chenxi.economy, lots },
    },
    stationLevelUps,
  };
}

export function growBeastsAtStart(save: Save) {
  const beastLevelUps = levelUpCarriedBeasts(getParty(save.chenxi));
  const { chenxi } = withParty(
    save,
    beastLevelUps.map(({ beast }) => beast),
  );
  const stationed = growStationedBeasts({ ...save, chenxi }, "player");
  return {
    chenxi: { ...stationed.chenxi, hp: null },
    beastLevelUps,
    stationLevelUps: stationed.stationLevelUps,
  };
}
