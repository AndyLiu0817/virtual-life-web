import { z } from "zod";
import { beastIdSchema } from "./beast-party-schema";
import { battleTuning } from "../data/battle-tuning";

const count = z.number().int().min(0);
const gearLevel = z.union([z.literal(1), z.literal(2), z.literal(3)]);
const equippedLevel = z.union([z.literal(0), gearLevel]);
const beastFields = {
  id: beastIdSchema,
  species: z.string(),
  level: count.min(1).max(battleTuning.maxBeastLevel),
  xp: count.default(0),
};

export const economySchema = z.object({
  items: z
    .object({
      lunchbox: count.default(0),
      beefnoodle: count.default(0),
      beastSnack: count.default(0),
      beastFeast: count.default(0),
      energyDrink: count.default(0),
    })
    .prefault({}),
  lastDrinkTurn: count.nullable().default(null),
  gear: z
    .object({
      hero: z
        .object({
          weapon: z.array(gearLevel).default([]),
          armor: z.array(gearLevel).default([]),
        })
        .prefault({}),
      equipped: z
        .object({
          weapon: equippedLevel.default(0),
          armor: equippedLevel.default(0),
        })
        .prefault({}),
      highestPurchased: z
        .object({
          weapon: equippedLevel,
          armor: equippedLevel,
          claw: equippedLevel,
          plate: equippedLevel,
          bell: equippedLevel,
        })
        .optional(),
      beastOwned: z.record(z.string(), count).default({}),
      beastEquipped: z.record(z.string(), z.string().nullable()).default({}),
    })
    .transform((gear) => {
      // 舊存檔只能從現有庫存推算，已售完的靈獸裝備數量為零。
      const levels = [3, 2, 1] as const;
      const heroTier = (id: keyof typeof gear.hero) =>
        levels.find((level) => gear.hero[id].includes(level)) ?? 0;
      const beastTier = (id: string) =>
        levels.find((level) => gear.beastOwned[`${id}-${level}`] > 0) ?? 0;
      return {
        ...gear,
        highestPurchased: gear.highestPurchased ?? {
          weapon: heroTier("weapon"),
          armor: heroTier("armor"),
          claw: beastTier("claw"),
          plate: beastTier("plate"),
          bell: beastTier("bell"),
        },
      };
    })
    .prefault({}),
  beastHouse: z.array(z.object(beastFields)).default([]),
  lots: z
    .record(
      z.string(),
      z.object({
        ...beastFields,
        owner: z.string().min(1),
        invested: count,
        hp: count.nullable().optional(),
      }),
    )
    .default({}),
  signboards: z
    .record(
      z.string(),
      z.object({
        owner: z.string().min(1),
        invested: count,
      }),
    )
    .default({}),
});

export const economyDefaults = () => economySchema.parse({});
