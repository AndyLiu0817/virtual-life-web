import { battleTuning } from "../data/battle-tuning";
import { basicAttackIds } from "../data/battle-cards";
import { z } from "zod";

const count = z.number().int().nonnegative();
const fillerCount = count.max(
  Math.ceil(battleTuning.deckSize / basicAttackIds.length),
);
const effect = z.object({ amount: z.number(), through: count });
export const bossBattleSchema = z.object({
  beast: z.object({ species: z.string(), level: count.min(1).max(30) }),
  enemyOrder: z.tuple([
    z.literal("lieleng"),
    z.literal("zhangmu"),
    z.literal("body"),
  ]),
  hp: z.object({
    ours: count,
    enemy: z.object({ lieleng: count, zhangmu: count, body: count }),
  }),
  cooldown: count,
  sealedActions: count,
  round: count.min(1),
  enemyActions: count,
  dealSeed: count,
  effects: z.record(z.string(), effect).default({}),
  pending: z
    .object({
      cardsPlayed: count,
      resonanceFactor: z.number().positive().optional(),
    })
    .nullable()
    .default(null),
  fillerCounts: z
    .tuple([fillerCount, fillerCount, fillerCount, fillerCount, fillerCount])
    .optional()
    .catch(undefined),
  transformSeen: z.boolean().default(false),
  shieldHp: count.default(0),
  shieldMax: count.default(0),
  shieldRound: count.default(0),
  shieldFailed: z.boolean().default(false),
  charge: z.enum(["none", "telegraph", "ready"]).default("none"),
  bodyRounds: count.default(0),
  interruptReady: z.boolean().default(false),
});
export type BossBattleSnapshot = z.infer<typeof bossBattleSchema>;

export const bossSchema = z.object({
  phase: z
    .enum(["locked", "ready", "retreated", "cleared", "failed"])
    .default("locked"),
  attempts: count.default(0),
  nextTurn: count.nullable().default(null),
  introSeen: z.boolean().default(false),
  battle: bossBattleSchema.nullable().catch(null).default(null),
  captureResolved: z.boolean().default(false),
});
export const resultSchema = z.object({
  outcome: z.enum(["cleared", "ordinary"]).nullable().default(null),
});
const rating = z.object({
  grade: z.enum(["S", "A", "B", "C"]),
  points: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  score: count.max(20),
  turn: count,
  assets: count,
  jobLevel: count,
  caught: count,
  wins: count,
});
export const campaignSchema = z.object({
  ratings: z.object({ chenxi: rating.optional() }).default({}),
  legendary: z.enum(["captured", "missed"]).nullable().default(null),
  flags: z
    .object({
      redemptionSeed: z.boolean().optional(),
      darkSeed: z.boolean().optional(),
    })
    .default({}),
  cosmetics: z.array(z.string()).default([]),
});
export type ChenxiRating = z.infer<typeof rating>;
export const bossDefaults = () => bossSchema.parse({});
export const resultDefaults = () => resultSchema.parse({});
