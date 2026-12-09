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

export type BeastLevelUp = ReturnType<typeof levelUpBeast<BeastProgress>>;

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

export function growBeastsAtStart(save: Save) {
  const { beast } = save.chenxi;
  const beastLevelUps = levelUpCarriedBeasts(beast ? [beast] : []);
  return {
    chenxi: {
      ...save.chenxi,
      hp: null,
      beast: beastLevelUps[0]?.beast ?? null,
    },
    beastLevelUps,
  };
}
