import { z } from "zod";
import entranceQuestions from "../data/entrance-questions.json" with { type: "json" };
import {
  entranceSubjects,
  entranceSubjectPlan,
  entrancePoints,
  entranceBankMinimum,
  juniorQuizPlan,
  juniorQuizRewards,
  type EntranceScores,
} from "../data/majors";
export { entranceSubjects } from "../data/majors";
import questions from "../data/questions.json" with { type: "json" };

import highQuizQuestions from "../data/gsat-questions.json" with { type: "json" };
import jointQuestions from "../data/joint-questions.json" with { type: "json" };

const text = z.string().trim().min(1);
export const categories = ["生活", "史地", "自然", "數學邏輯", "社會"] as const;
const questionSchema = z
  .object({
    id: text,
    category: z.enum(categories),
    difficulty: z.enum(["easy", "normal", "hard"]),
    prompt: text,
    options: z.array(z.object({ text, correct: z.boolean() })).length(4),
  })
  .refine(
    ({ options }) =>
      options.filter(({ correct }) => correct).length === 1 &&
      new Set(options.map(({ text }) => text)).size === 4,
  );

export const bankSchema = z
  .array(questionSchema)
  .min(10)
  .refine(
    (bank) =>
      new Set(bank.map(({ id }) => id)).size === bank.length &&
      new Set(bank.map(({ prompt }) => prompt)).size === bank.length,
  );
export const questionBank = bankSchema.parse(questions);
const entranceQuestionSchema = questionSchema.safeExtend({
  subject: z.enum(entranceSubjects),
});
export const entranceBankSchema = z
  .array(entranceQuestionSchema)
  .refine((bank) =>
    entranceSubjects.every((subject) =>
      Object.entries(entranceBankMinimum).every(
        ([difficulty, minimum]) =>
          bank.filter(
            (q) => q.subject === subject && q.difficulty === difficulty,
          ).length >= minimum,
      ),
    ),
  );
export const entranceBank = entranceBankSchema.parse(entranceQuestions);
export type Question = z.infer<typeof questionSchema> & {
  subject?: keyof EntranceScores;
};
export const schoolQuestionBanks = {
  junior: questionBank,
  high: bankSchema.parse(highQuizQuestions),
  university: bankSchema.parse(jointQuestions),
};
const allQuestions = [
  ...Object.values(schoolQuestionBanks).flat(),
  ...entranceBank,
];
bankSchema.parse(allQuestions);
export const questionsById = new Map(
  allQuestions.map((question): [string, Question] => [question.id, question]),
);
export const examPlans = {
  quiz: ["easy", "easy", "easy", "easy", "normal"],
  juniorQuiz: juniorQuizPlan,
  contestTrivia: [
    "easy",
    "easy",
    "easy",
    "easy",
    "easy",
    "normal",
    "normal",
    "normal",
    "normal",
    "normal",
  ],
  universityEntrance: entranceSubjects.flatMap(() => entranceSubjectPlan),
} as const;
export type Assessment = keyof typeof examPlans;
export const allowsAssists = (kind: string) => kind === "universityEntrance";

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let end = result.length - 1; end > 0; end--) {
    const index = Math.floor(random() * (end + 1));
    [result[end], result[index]] = [result[index], result[end]];
  }
  return result;
}

function drawEntrance(seen: ReadonlySet<string>, random: () => number) {
  return entranceSubjects.flatMap((subject) => {
    const available = shuffle(
      entranceBank.filter((q) => q.subject === subject),
      random,
    );
    return entranceSubjectPlan.map((difficulty) => {
      const index = available.findIndex(
        (q) => q.difficulty === difficulty && !seen.has(q.id),
      );
      const fresh = available.findIndex((q) => !seen.has(q.id));
      const matching = available.findIndex((q) => q.difficulty === difficulty);
      return available.splice(
        index >= 0 ? index : fresh >= 0 ? fresh : Math.max(matching, 0),
        1,
      )[0];
    });
  });
}

export function drawQuestions(
  kind: Assessment,
  seenIds: readonly string[],
  random = Math.random,
  stage: keyof typeof schoolQuestionBanks = "junior",
) {
  const seen = new Set(seenIds);
  if (kind === "universityEntrance") return drawEntrance(seen, random);
  const bank = schoolQuestionBanks[stage];
  const available = shuffle(
    stage === "university"
      ? bank.filter(({ difficulty }) => difficulty !== "hard")
      : bank,
    random,
  );
  const fresh = available.filter(({ id }) => !seen.has(id));
  const selected: Question[] = [];
  const missing: Question["difficulty"][] = [];

  function take(pool: Question[], difficulty?: Question["difficulty"]) {
    const index = pool.findIndex(
      (question) =>
        !selected.includes(question) &&
        (!difficulty || difficulty === question.difficulty),
    );
    if (index === -1) return false;
    selected.push(pool[index]);
    return true;
  }

  for (const difficulty of examPlans[kind]) {
    if (!take(fresh, difficulty)) missing.push(difficulty);
  }
  for (const difficulty of missing) {
    if (!take(fresh)) take(available, difficulty) || take(available);
  }
  return shuffle(selected, random);
}

export const juniorQuizReward = (correct: number) => ({
  intellect:
    juniorQuizRewards.intellect +
    Math.round(
      (juniorQuizRewards.intellectSpread * correct) / juniorQuizPlan.length,
    ),
  cash:
    juniorQuizRewards.cash +
    Math.round(
      (juniorQuizRewards.cashSpread * correct) / juniorQuizPlan.length,
    ),
});

export function scoreEntrance(attempt: Attempt): EntranceScores {
  const scores = { math: 0, science: 0, social: 0, language: 0 };
  for (const { id, answer } of attempt.items) {
    const question = questionsById.get(id);
    if (
      question?.subject &&
      answer !== null &&
      question.options[answer].correct
    )
      scores[question.subject] += entrancePoints;
  }
  return scores;
}
export const intellectAssists = (intellect: number) =>
  Math.min(3, Math.floor(intellect / 100));
export const quizReward = (correct: number) =>
  correct >= 4
    ? { intellect: 15, cash: 500 }
    : correct >= 2
      ? { intellect: 12, cash: 200 }
      : { intellect: 4, cash: 50 };

const optionIndex = z.number().int().min(0).max(3);
export const attemptSchema = z
  .object({
    kind: z.enum([
      "quiz",
      "juniorQuiz",
      "gsat",
      "universityEntrance",
      "contestTrivia",
    ]),
    items: z.array(
      z.object({
        id: text,
        answer: optionIndex.nullable(),
        removed: optionIndex.nullable(),
      }),
    ),
  })
  .refine(({ kind, items }) => {
    if (
      kind === "gsat" ||
      (kind === "universityEntrance" &&
        items.length !== examPlans.universityEntrance.length)
    )
      return true;
    if (
      items.length !== examPlans[kind].length ||
      new Set(items.map(({ id }) => id)).size !== items.length ||
      items.some(({ id }, index) => {
        const question = questionsById.get(id);
        return (
          !question ||
          (kind === "universityEntrance" &&
            question.subject !==
              entranceSubjects[Math.floor(index / entranceSubjectPlan.length)])
        );
      })
    )
      return false;
    let unanswered = false;
    let used = 0;
    for (const { id, answer, removed } of items) {
      if (unanswered && (answer !== null || removed !== null)) return false;
      if (removed !== null) {
        if (
          answer === removed ||
          questionsById.get(id)?.options[removed].correct !== false
        )
          return false;
        used++;
      }
      unanswered = answer === null;
    }
    return used <= (allowsAssists(kind) ? 3 : 0);
  });
export type Attempt = Omit<z.infer<typeof attemptSchema>, "kind"> & {
  kind: Assessment;
};

export function startAssessment(
  kind: Assessment,
  seenIds: readonly string[],
  stage?: keyof typeof schoolQuestionBanks,
  random = Math.random,
): Attempt {
  return {
    kind,
    items: drawQuestions(kind, seenIds, random, stage).map(({ id }) => ({
      id,
      answer: null,
      removed: null,
    })),
  };
}

export const scoreAttempt = (attempt: Attempt) =>
  attempt.items.filter(
    ({ id, answer }) =>
      answer !== null && questionsById.get(id)!.options[answer].correct,
  ).length;

export const remainingAssists = (attempt: Attempt, intellect: number) =>
  !allowsAssists(attempt.kind)
    ? 0
    : Math.max(
        0,
        intellectAssists(intellect) -
          attempt.items.filter(({ removed }) => removed !== null).length,
      );

export function useAssist(
  attempt: Attempt,
  intellect: number,
  random = Math.random,
) {
  const item = attempt.items.find(({ answer }) => answer === null);
  if (
    !item ||
    item.removed !== null ||
    remainingAssists(attempt, intellect) === 0
  )
    return;
  const wrong = [0, 1, 2, 3].filter(
    (index) => !questionsById.get(item.id)!.options[index].correct,
  );
  item.removed = wrong[Math.floor(random() * wrong.length)];
}
