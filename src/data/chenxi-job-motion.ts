import manifest from "../../art/jobs/jobs-manifest.json";

// Every tier 4 and 5 job has dedicated floating pawn art.
export const floatJobs = new Set(
  manifest.jobs
    .filter(({ tier }) => tier === 4 || tier === 5)
    .map(({ id }) => id),
);
