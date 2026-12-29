import { z } from "zod";
import { jobNames } from "../data/chenxi-jobs";

const jobName = z.enum(jobNames);

export const ngPlusSchema = z
  .object({
    pastJob: jobName.nullable().default(null),
    jobLock: jobName.nullable().default(null),
    turnLimit: z.number().int().positive().nullable().default(null),
    run: z.number().int().nonnegative().default(0),
  })
  .nullable()
  .default(null);

export const ngPlusDefaults = () => null;

export type NgPlusState = z.infer<typeof ngPlusSchema>;
