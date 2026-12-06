import { z } from "zod";
import { chenxiStory } from "../data/chenxi-story";

export const storySchema = z.object({
  awakened: z.boolean().default(false),
  shadowIntroSeen: z.boolean().default(false),
  policeChoice: z.enum(["police", "release"]).nullable().default(null),
  gangChoice: z.enum(["join", "refuse"]).nullable().default(null),
  dreamsSeen: z.number().int().min(0).max(chenxiStory.dreams).default(0),
  boxBrought: z.boolean().default(false),
  familyChoice: z.enum(["told", "silent"]).nullable().default(null),
});

export function storyDefaults() {
  return storySchema.parse({});
}
