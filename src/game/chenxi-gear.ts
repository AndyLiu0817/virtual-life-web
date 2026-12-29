import { beastGear, gearBoostJob, heroGear } from "../data/chenxi-economy";
import { maxHp } from "../data/battle-tuning";
import { beastStats, type BeastId } from "../data/beasts";
import { findBeast, releaseBeastGear } from "./beast-party";
import { holdsJob } from "./chenxi-perks";
import type { Save } from "./saves";

export type HeroGear = keyof typeof heroGear;
export type GearLevel = 1 | 2 | 3;
export type BeastGear = keyof typeof beastGear;

type CityGearSave = Pick<Save, "stage" | "chenxi">;

export const cityEconomy = (save: CityGearSave) =>
  save.stage === "chenxi" ? save.chenxi.economy : undefined;

export const gearBonus = (save: CityGearSave, bonus: number) =>
  bonus + (holdsJob(save, "修護技工") ? gearBoostJob.修護技工 : 0);

export function heroGearBonus(save: CityGearSave, type: HeroGear) {
  const level = cityEconomy(save)?.gear.equipped[type];
  return level ? gearBonus(save, heroGear[type].levels[level - 1].bonus) : 0;
}

export function heroMaxHp(save: CityGearSave & Pick<Save, "stats">): number {
  return Math.round(
    maxHp(save.stats.fitness) * (1 + heroGearBonus(save, "armor")),
  );
}

export function withEconomy(
  save: Save,
  economy: Save["chenxi"]["economy"],
): Save {
  const updated = { ...save, chenxi: { ...save.chenxi, economy } };
  if (updated.chenxi.hp !== null)
    updated.chenxi.hp = Math.min(updated.chenxi.hp, heroMaxHp(updated));
  return updated;
}

export const beastGearKey = (type: BeastGear, level: GearLevel) =>
  `${type}-${level}`;

export function beastGearByKey(key: string | null | undefined) {
  if (!key) return;
  const [type, level] = key.split("-");
  if (!Object.hasOwn(beastGear, type)) return;
  const spec = beastGear[type as BeastGear];
  const rank = Number(level);
  if (!spec.levels[rank - 1] || key !== `${type}-${rank}`) return;
  return { ...spec, ...spec.levels[rank - 1], level: rank as GearLevel };
}

export function freeBeastGear(
  gear: Save["chenxi"]["economy"]["gear"],
  key: string,
) {
  return (
    (gear.beastOwned[key] ?? 0) -
    Object.values(gear.beastEquipped).filter((equipped) => equipped === key)
      .length
  );
}

export function equipHero(save: Save, type: HeroGear, level: GearLevel | 0) {
  const economy = cityEconomy(save);
  if (!economy || (level && !economy.gear.hero[type].includes(level)))
    return save;
  return withEconomy(save, {
    ...economy,
    gear: {
      ...economy.gear,
      equipped: { ...economy.gear.equipped, [type]: level },
    },
  });
}

export function equipBeast(save: Save, id: string, key: string | null) {
  const economy = cityEconomy(save);
  if (
    !economy ||
    !findBeast(save, id) ||
    (economy.gear.beastEquipped[id] ?? null) === key
  )
    return save;
  if (key === null) return withEconomy(save, releaseBeastGear(economy, id));
  if (!beastGearByKey(key) || freeBeastGear(economy.gear, key) <= 0)
    return save;
  return withEconomy(save, {
    ...economy,
    gear: {
      ...economy.gear,
      beastEquipped: { ...economy.gear.beastEquipped, [id]: key },
    },
  });
}

export function equippedBeastStats(
  save: Save,
  { id, species, level }: { id: string; species: BeastId; level: number },
) {
  const stats = beastStats(species, level);
  const gear = beastGearByKey(cityEconomy(save)?.gear.beastEquipped[id]);
  if (gear)
    stats[gear.stat] = Math.round(
      stats[gear.stat] * (1 + gearBonus(save, gear.bonus)),
    );
  return stats;
}
