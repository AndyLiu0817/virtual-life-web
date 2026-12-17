import {
  entranceSubjects,
  majorIds,
  majors,
  sportsThresholds,
  subjectLabels,
  universityTurnsPerYear,
  universityYears,
  type EntranceScores,
  type MajorId,
} from "../data/majors";
import type { Save } from "./saves";

export function majorRequirements(
  id: MajorId,
  scores: EntranceScores,
  stats: { fitness: number },
) {
  if (id === "sports") {
    const { anySubject, fitness } = sportsThresholds;
    const best = Math.max(
      ...entranceSubjects.map((subject) => scores[subject]),
    );
    return [
      {
        label: "任一科",
        minimum: anySubject,
        missing: Math.max(0, anySubject - best),
        unit: " 分",
      },
      {
        label: "體能",
        minimum: fitness,
        missing: Math.max(0, fitness - stats.fitness),
        unit: "",
      },
    ];
  }
  const thresholds: Partial<EntranceScores> = majors[id].thresholds;
  return entranceSubjects.flatMap((subject) => {
    const minimum = thresholds[subject];
    return minimum === undefined
      ? []
      : [
          {
            label: subjectLabels[subject],
            minimum,
            missing: Math.max(0, minimum - scores[subject]),
            unit: " 分",
          },
        ];
  });
}

export const qualifyingMajors = (
  scores: EntranceScores,
  stats: { fitness: number },
) =>
  majorIds.filter((id) =>
    majorRequirements(id, scores, stats).every(({ missing }) => !missing),
  );

export const majorMatchesJob = (major: MajorId | null, job: string) =>
  major !== null && majors[major].jobs.includes(job);

export const universityYear = (turn: number) =>
  Math.max(
    1,
    Math.min(
      universityYears.length,
      Math.floor(turn / universityTurnsPerYear) + 1,
    ),
  );

export const yearlySkillAvailable = (save: Save, major: "cs" | "sports") =>
  save.stage === "university" &&
  save.major === major &&
  save.majorSkillYear !== universityYear(save.turn);
