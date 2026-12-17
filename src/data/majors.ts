export const entranceSubjects = [
  "math",
  "science",
  "social",
  "language",
] as const;
export type EntranceSubject = (typeof entranceSubjects)[number];
export type EntranceScores = Record<EntranceSubject, number>;
export const subjectLabels = {
  math: "數學",
  science: "自然",
  social: "社會",
  language: "語文",
};
export const entranceSubjectPlan = [
  "easy",
  "normal",
  "normal",
  "hard",
  "hard",
] as const;
export const entrancePoints = 20;
export const entranceBankMinimum = { easy: 3, normal: 5, hard: 4 };

export const majorIds = [
  "cs",
  "medicine",
  "law",
  "business",
  "art",
  "sports",
] as const;
export type MajorId = (typeof majorIds)[number];

export const majors = {
  cs: {
    name: "資訊工程系",
    thresholds: { math: 80, science: 60 },
    skill: "每學年一次，看完骰子後可以重擲。",
    jobs: ["程式設計師", "工程師", "工程助理", "研究員", "電競選手"],
  },
  medicine: {
    name: "醫學系",
    thresholds: { science: 80, math: 60 },
    skill: "事件格的負面效果減半，損失無條件進位。",
    jobs: ["護理師", "醫師", "心理師", "靈醫"],
  },
  law: {
    name: "法律系",
    thresholds: { social: 80, language: 60 },
    skill: "一般事件可以從兩個候選事件中選擇。",
    jobs: ["律師", "徵信偵探", "特勤警察", "社工", "記者"],
  },
  business: {
    name: "商管系",
    thresholds: { math: 60, social: 60 },
    skill: "起點獎金與好事件的現金收入提高 20%。",
    jobs: ["業務", "門市", "會計", "會計師", "房仲", "創業家", "助理"],
  },
  art: {
    name: "藝術設計系",
    thresholds: { language: 60 },
    skill: "遊戲格的現金與能力獎勵提高 30%。",
    jobs: ["攝影師", "美容師", "造型師", "偶像"],
  },
  sports: {
    name: "體育系",
    thresholds: {},
    skill: "每學年一次，擲骰前可以指定骰子的點數範圍。",
    jobs: ["保全", "消防員", "職業運動員", "靈甲戰士"],
  },
} satisfies Record<
  MajorId,
  {
    name: string;
    thresholds: Partial<EntranceScores>;
    skill: string;
    jobs: string[];
  }
>;

export const sportsThresholds = { anySubject: 40, fitness: 250 };
export const majorTuning = {
  medicineLoss: 0.5,
  businessCash: 1.2,
  artReward: 1.3,
  promotionUp: 0.75,
  promotionStay: 0.95,
  sportsRanges: [
    [1, 3],
    [4, 6],
  ],
} as const;

export const universityYears = ["大一", "大二", "大三", "大四"] as const;
export const universityTurnsPerYear = 5;
export const directCityStart = {
  stat: 300,
  cash: 30_000,
  major: "business",
} as const;
export const turnaroundCash = 10_000;
export const juniorQuizPlan = ["easy", "easy", "normal"] as const;
export const juniorQuizRewards = {
  intellect: 4,
  intellectSpread: 11,
  cash: 50,
  cashSpread: 450,
};
