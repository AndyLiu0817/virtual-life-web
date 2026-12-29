import { freshman, jobs, jobStatThreshold } from "../data/chenxi-jobs";
import { highestJobLevel, jobRestriction } from "./chenxi";
import { STAT_LABELS, type Stat } from "./opening";
import type { Save } from "./saves";

const stats = Object.keys(STAT_LABELS) as Stat[];

export function careerPaths(save: Save) {
  const current = save.chenxi.job;
  const entries = jobs.map((job) => {
    const final = job.finalRequirements;
    const requirements = final
      ? jobs
          .filter((j) => j.tier === 4)
          .map((j) => [j.name, final.level] as const)
      : (job.experience ?? []);
    const prior = requirements.map(([name, level]) => ({
      name,
      level,
      highest: highestJobLevel(save, name),
    }));
    const required = final?.jobs ?? job.required ?? 0;
    const completed = prior.filter((p) => p.highest >= p.level).length;
    const remaining = Math.max(0, required - completed);
    const attributes = (final ? stats : (job.stats ?? [])).map((key) => ({
      label: STAT_LABELS[key],
      value: save.stats[key],
      target: final?.allStats ?? jobStatThreshold(job),
    }));
    const examBlocked = job.examLocked && save.ending === "universityExamFail";
    const missing =
      remaining +
      attributes.filter((a) => a.value < a.target).length +
      Number(examBlocked) +
      Number(!!final && save.cash < final.cash);
    const restriction = jobRestriction(save, job);
    const active = job.name === current;
    const ready = !active && job.tier > 0 && !restriction;
    const sources = job.tier === 1 ? [freshman] : prior.map((p) => p.name);
    return {
      job,
      active,
      ready,
      restriction,
      examBlocked,
      missing,
      completed,
      remaining,
      required,
      prior,
      attributes,
      sources,
    };
  });
  type Career = (typeof entries)[number];
  const byName = (name: string) => entries.find((e) => e.job.name === name)!;
  const successors = (name: string) =>
    entries.filter((e) => e.sources.includes(name));
  const direct = successors(current);
  const next = direct.length
    ? direct
    : entries.filter((e) => !e.active && e.job.tier === 1);
  const nearest = (a: Career, b: Career) =>
    Number(a.examBlocked) - Number(b.examBlocked) ||
    a.missing - b.missing ||
    deficit(a) - deficit(b);
  function deficit(entry: Career) {
    return entry.attributes.reduce(
      (sum, a) => sum + Math.max(0, a.target - a.value),
      0,
    );
  }
  // Pick one valid combination for "any N" and retain the alternatives in the checklist.
  function route(target: Career) {
    const path = new Map<Career, number>();
    function visit(entry: Career, level = 0) {
      if (path.has(entry)) {
        path.set(entry, Math.max(path.get(entry)!, level));
        return;
      }
      if (entry.job.tier === 1) path.set(byName(freshman), 0);
      const priority = (p: Career["prior"][number]) =>
        p.highest >= p.level
          ? 0
          : p.name === current
            ? 1
            : p.highest
              ? 2
              : byName(p.name).ready
                ? 3
                : 4;
      const choices = [...entry.prior].sort(
        (a, b) =>
          priority(a) - priority(b) || nearest(byName(a.name), byName(b.name)),
      );
      for (const p of choices.slice(0, entry.required))
        visit(byName(p.name), p.level);
      path.set(entry, level);
    }
    visit(target);
    return path;
  }
  return {
    entries,
    byName,
    successors,
    next: next.sort(nearest),
    route,
    nearest,
  };
}
export type Career = ReturnType<typeof careerPaths>["entries"][number];
