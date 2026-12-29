import type { Save } from "./saves";

export function perkJobs(save: Pick<Save, "chenxi">) {
  const jobs = [save.chenxi.job];
  const past = save.chenxi.ngPlus?.pastJob;
  if (past && past !== save.chenxi.job) jobs.push(past);
  return jobs;
}

export function holdsJob(save: Pick<Save, "chenxi">, name: string) {
  return perkJobs(save).includes(name);
}

export function shopJob(save: Pick<Save, "chenxi">) {
  const jobs = perkJobs(save);
  return (
    jobs.find((job) => job === "門市") ??
    jobs.find((job) => ["護理師", "廚師", "造型師"].includes(job)) ??
    save.chenxi.job
  );
}

export function stockJob(save: Pick<Save, "chenxi">) {
  const jobs = perkJobs(save);
  if (jobs.includes("程式設計師")) return "程式設計師";
  if (jobs.includes("會計")) return "會計";
  return save.chenxi.job;
}
