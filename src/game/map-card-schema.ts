import { mapCardTuning } from "../data/map-card-tuning";
import { z } from "zod";
import { isMapCardId } from "../data/map-cards";

export const armedMapCards = [
  "swiftshoes",
  "twinroll",
  "backtrack",
  "extraturn",
] as const;
export type ArmedMapCard = (typeof armedMapCards)[number];
export const isArmedMapCard = (id: string): id is ArmedMapCard =>
  armedMapCards.some((card) => card === id);

export const mapHandSchema = z
  .array(z.string())
  .default([])
  .transform((ids): string[] => ids.filter(isMapCardId));
export const cardStatusFields = {
  shielded: z.boolean().default(false),
  frozen: z.boolean().default(false),
  lost: z.boolean().default(false),
  freezeImmuneUntil: z.number().int().nonnegative().nullable().default(null),
  usedTurn: z.number().int().nonnegative().nullable().default(null),
};
export const mapCardsSchema = z.object({
  ...cardStatusFields,
  rentUp: z
    .object({
      player: z.boolean().default(false),
      shadow: z.boolean().default(false),
    })
    .default({ player: false, shadow: false }),
  closed: z.record(z.string(), z.number().int().nonnegative()).default({}),
  log: z
    .array(
      z.object({
        by: z.enum(["player", "shadow"]),
        id: z.string(),
        turn: z.number().int().nonnegative(),
      }),
    )
    .default([])
    .transform((log) =>
      log.filter(({ id }) => isMapCardId(id)).slice(-mapCardTuning.logLimit),
    ),
  armed: z
    .object({ id: z.string() })
    .nullable()
    .default(null)
    .transform((armed) =>
      armed && isArmedMapCard(armed.id) ? { id: armed.id } : null,
    ),
  extraRoll: z.boolean().default(false),
  deityTurn: z.number().int().nonnegative().nullable().default(null),
});
export const mapCardsDefaults = () => mapCardsSchema.parse({});
