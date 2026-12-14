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
export const mapCardsSchema = z.object({
  usedTurn: z.number().int().nonnegative().nullable().default(null),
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
