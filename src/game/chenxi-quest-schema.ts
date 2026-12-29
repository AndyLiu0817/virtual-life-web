import { z } from "zod";

const count = z.number().int().nonnegative();
const questId = z.string().min(1);

export const activeQuestSchema = z.object({
  id: questId,
  acceptedTurn: count,
  deadlineTurn: count,
  shadowWins: count.default(0),
  minigameS: count.default(0),
  beastIds: z.array(z.string()).default([]),
  occupyOwned: count.default(0),
  leftStart: z.boolean().default(false),
  district: z.string().optional(),
});

export const questSchema = z.object({
  active: z.array(activeQuestSchema).default([]),
  completed: z.array(questId).default([]),
  failed: z.array(questId).default([]),
  chainComplete: z.boolean().default(false),
  fatherCharm: z.boolean().default(false),
  minigameS: count.default(0),
  lastMinigameTier: z.enum(["S", "A", "B", "C"]).nullable().default(null),
});

export type QuestState = z.infer<typeof questSchema>;
export type ActiveQuest = z.infer<typeof activeQuestSchema>;

export function questDefaults(): QuestState {
  return questSchema.parse({});
}
