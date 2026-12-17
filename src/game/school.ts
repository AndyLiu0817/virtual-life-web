import type { MajorId } from "../data/majors";
import { qualifyingMajors } from "./majors";
export { universityYear } from "./majors";
import { schoolBoards } from "../data/school-board";
import { scoreEntrance, scoreAttempt, type Attempt } from "./questions";
import type { Save } from "./saves";

export function enterSchool(save: Save, stage: "high" | "university"): Save {
  return {
    ...save,
    stage,
    turn: 0,
    boardTile: schoolBoards[stage].start,
    previousTile: null,
    nextTile: null,
  };
}

function recordExam(save: Save, attempt: Attempt, correct: number): Save {
  return {
    ...save,
    updatedAt: new Date().toISOString(),
    entranceAttempt: null,
    examResultPending: true,
    exams: [...save.exams, { id: attempt.kind, correct }],
    seenQuestionIds: [
      ...new Set([
        ...save.seenQuestionIds,
        ...attempt.items.map(({ id }) => id),
      ]),
    ],
  };
}

export function finishEntrance(save: Save, attempt: Attempt): Save {
  return {
    ...recordExam(save, attempt, scoreAttempt(attempt)),
    education: "high",
    entranceScores: scoreEntrance(attempt),
  };
}

export function settleEntranceResult(save: Save, major?: MajorId): Save {
  if (!save.examResultPending || !save.entranceScores) return save;
  const eligible = qualifyingMajors(save.entranceScores, save.stats);
  const completed = {
    ...save,
    examResultPending: false,
    updatedAt: new Date().toISOString(),
  };
  if (!eligible.length)
    return {
      ...completed,
      stage: "earlyExit",
      ending: "universityExamFail",
      hiddenJobUnlock: true,
    };
  if (!major || !eligible.includes(major)) return save;
  return enterSchool(
    { ...completed, major, majorSkillYear: null },
    "university",
  );
}

export function graduate(save: Save): Save {
  return {
    ...save,
    stage: "graduated",
    education: "university",
    ending: "universityGraduate",
    updatedAt: new Date().toISOString(),
  };
}
