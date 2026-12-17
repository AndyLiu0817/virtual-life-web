import { expect, it } from "vitest";
import {
  bankSchema,
  categories,
  drawQuestions,
  intellectAssists,
  entranceBank,
  entranceBankSchema,
  entranceSubjects,
  scoreEntrance,
  questionBank,
  questionsById,
  quizReward,
  remainingAssists,
  scoreAttempt,
  schoolQuestionBanks,
  startAssessment,
  useAssist,
} from "../src/game/questions";

it("首批題庫有五類各 12 題，且每類都有三種難度", () => {
  expect(questionBank).toHaveLength(60);
  for (const category of categories) {
    const group = questionBank.filter(
      (question) => question.category === category,
    );
    expect(group).toHaveLength(12);
    expect(new Set(group.map(({ difficulty }) => difficulty))).toEqual(
      new Set(["easy", "normal", "hard"]),
    );
  }
});

it("驗證四個不同選項、唯一正解和不重複的題目編號", () => {
  const [first, ...rest] = questionBank;
  const options = first.options;
  const invalid = [
    options.slice(1),
    options.map((option) => ({ ...option, correct: true })),
    options.map((option) => ({ ...option, correct: false })),
    options.map((option) => ({ ...option, text: "重複選項" })),
  ];
  for (const bad of invalid) {
    expect(
      bankSchema.safeParse([{ ...first, options: bad }, ...rest]).success,
    ).toBe(false);
  }
  expect(bankSchema.safeParse([first, first, ...rest]).success).toBe(false);
});

it("按考試類型配置難度，並在題庫不足時才重用舊題", () => {
  const quiz = drawQuestions("quiz", []);
  expect(quiz.filter(({ difficulty }) => difficulty === "easy")).toHaveLength(
    4,
  );
  const exam = drawQuestions(
    "universityEntrance",
    quiz.map(({ id }) => id),
  );
  expect(exam.filter(({ difficulty }) => difficulty === "hard")).toHaveLength(
    8,
  );
  expect(new Set([...quiz, ...exam].map(({ id }) => id)).size).toBe(25);
  const fresh = questionBank.slice(-2);
  const seen = questionBank.slice(0, -2).map(({ id }) => id);
  const refill = drawQuestions("quiz", seen);
  expect(new Set(refill.map(({ id }) => id)).size).toBe(5);
  expect(refill).toEqual(expect.arrayContaining(fresh));
});

it("依答對題數計分，聯考依科目分開計分", () => {
  const attempt = startAssessment("universityEntrance", []);
  attempt.items.forEach((item, index) => {
    item.answer = questionsById
      .get(item.id)!
      .options.findIndex(({ correct }) => correct === index < 6);
  });
  expect(scoreAttempt(attempt)).toBe(6);
  expect(scoreEntrance(attempt)).toEqual({
    math: 100,
    science: 20,
    social: 0,
    language: 0,
  });
});

it("小考六種分數依規則對應三個獎勵級距", () => {
  expect([0, 1, 2, 3, 4, 5].map(quizReward)).toEqual([
    { intellect: 4, cash: 50 },
    { intellect: 4, cash: 50 },
    { intellect: 12, cash: 200 },
    { intellect: 12, cash: 200 },
    { intellect: 15, cash: 500 },
    { intellect: 15, cash: 500 },
  ]);
});

it("智力每達 100 給一次輔助，上限三次，每題最多刪去一個錯誤選項", () => {
  expect([0, 99, 100, 199, 200, 299, 300, 9999].map(intellectAssists)).toEqual([
    0, 0, 1, 1, 2, 2, 3, 3,
  ]);
  expect(remainingAssists(startAssessment("quiz", []), 999)).toBe(0);
  const attempt = startAssessment("universityEntrance", []);
  const first = attempt.items[0];
  useAssist(attempt, 200);
  expect(questionsById.get(first.id)!.options[first.removed!].correct).toBe(
    false,
  );
  const removed = first.removed;
  useAssist(attempt, 200);
  expect(first.removed).toBe(removed);
  expect(remainingAssists(attempt, 200)).toBe(1);
  first.answer = questionsById
    .get(first.id)!
    .options.findIndex(({ correct }) => correct);
  useAssist(attempt, 200);
  expect(remainingAssists(attempt, 200)).toBe(0);
});

it("三個題庫各有五類、每類 12 題，題號與題幹全域唯一", () => {
  for (const bank of Object.values(schoolQuestionBanks)) {
    expect(bankSchema.parse(bank)).toHaveLength(60);
    for (const category of categories) {
      expect(
        bank.filter((question) => question.category === category),
      ).toHaveLength(12);
    }
  }
  expect(
    bankSchema.parse(Object.values(schoolQuestionBanks).flat()),
  ).toHaveLength(180);
});

it("聯考依序出四科、保留難度順序且第二次不重複", () => {
  const first = drawQuestions("universityEntrance", [], () => 0.5);
  const seen = first.map(({ id }) => id);
  const second = drawQuestions("universityEntrance", seen, () => 0.5);
  expect(new Set([...seen, ...second.map(({ id }) => id)]).size).toBe(40);
  for (const draw of [first, second]) {
    expect(draw.every((q) => entranceBank.some(({ id }) => id === q.id))).toBe(
      true,
    );
    for (const [index, subject] of entranceSubjects.entries()) {
      const questions = draw.slice(index * 5, index * 5 + 5);
      expect(questions.map((q) => q.subject)).toEqual(Array(5).fill(subject));
      expect(questions.map((q) => q.difficulty)).toEqual([
        "easy",
        "normal",
        "normal",
        "hard",
        "hard",
      ]);
    }
  }
});

it("聯考優先同科新題，題數不足才回用舊題", () => {
  const fresh = entranceBank.filter(
    (q) => q.subject === "math" && q.difficulty === "normal",
  );
  const seen = entranceBank
    .filter((q) => !fresh.includes(q))
    .map(({ id }) => id);
  const draw = drawQuestions("universityEntrance", seen, () => 0.5);
  expect(draw).toHaveLength(20);
  expect(
    draw
      .slice(0, 5)
      .map(({ id }) => id)
      .sort(),
  ).toEqual(fresh.map(({ id }) => id).sort());
  expect(new Set(draw.map(({ id }) => id)).size).toBe(20);
  expect(entranceBankSchema.safeParse(entranceBank.slice(1)).success).toBe(
    false,
  );
  expect(entranceBankSchema.parse(entranceBank)).toHaveLength(48);
});

it.each(["quiz", "contestTrivia"] as const)(
  "%s 隨學段換題庫，大學只出易與中",
  (kind) => {
    for (const stage of ["junior", "high", "university"] as const) {
      const bank = schoolQuestionBanks[stage];
      const draw = drawQuestions(
        kind,
        bank.map(({ id }) => id),
        () => 0.5,
        stage,
      );
      expect(draw).toHaveLength(kind === "quiz" ? 5 : 10);
      expect(draw.every((question) => bank.includes(question))).toBe(true);
      if (stage === "university")
        expect(draw.every(({ difficulty }) => difficulty !== "hard")).toBe(
          true,
        );
    }
  },
);
