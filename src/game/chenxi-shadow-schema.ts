import { z } from "zod";
import { freshman, jobNames } from "../data/chenxi-jobs";
import { chenxiMainline } from "../data/chenxi-mainline";
import { chenxiRival, rivalPersonalityIds } from "../data/chenxi-rival";

import { cardStatusFields, mapHandSchema } from "./map-card-schema";

const count = z.number().int().nonnegative();
const jobLevel = z.union([z.literal(1), z.literal(2), z.literal(3)]);

export const shadowSchema = z.object({
  ...cardStatusFields,
  lastTrapTurn: count.nullable().default(null),
  mapHand: mapHandSchema,
  skipTurn: z.boolean().default(false),
  doubleSalary: z.boolean().default(false),
  active: z.boolean().default(false),
  tile: count.default(chenxiMainline.shadow.startTile),
  previousTile: count.nullable().default(null),
  cash: count.default(chenxiMainline.shadow.startCash),
  job: z.enum(jobNames).default(freshman),
  jobLevel: jobLevel.default(1),
  wins: count.default(0),
  losses: count.default(0),
  duels: count.default(0),
  wavered: z.boolean().default(false),
  lastDuelTurn: count.nullable().default(null),
  line: count.default(0),
  personality: z.enum(rivalPersonalityIds).default(chenxiRival.personality),
  handRevealUntil: count.nullable().default(null),
});

export function shadowDefaults() {
  return shadowSchema.parse({});
}
