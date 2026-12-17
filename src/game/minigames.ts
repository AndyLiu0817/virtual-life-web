import { majorTuning } from "../data/majors";
import { boostActivityReward } from "./deities";
import type { Save } from "./saves";

export const minigames = {
  rhythm: {
    name: "節奏拍擊",
    stat: "fitness",
    normal: 70,
    excellent: 95,
    unit: "%",
    instructions: "音符落進亮框時，點一下拍擊區。亂點會降低準確率。",
  },
  memory: {
    name: "記憶翻牌",
    stat: "intellect",
    normal: 60,
    excellent: 40,
    unit: " 秒",
    instructions: "每次翻兩張牌。翻錯加 2 秒，60 秒內找出全部 8 對相同圖案。",
  },
  math: {
    name: "數字快算",
    stat: "intellect",
    normal: 8,
    excellent: 12,
    unit: " 題",
    instructions: "點選正確答案。答錯扣 1 分，45 秒內盡量多答對幾題。",
  },
  shoot: {
    name: "準心射擊",
    stat: "fitness",
    normal: 15,
    excellent: 23,
    unit: " 個",
    instructions: "看到靶子就點它。30 秒內盡量多命中，打空扣 1 分。",
  },
  whack: {
    name: "打地鼠",
    stat: "fitness",
    normal: 20,
    excellent: 30,
    unit: " 隻",
    instructions:
      "小怪獸從洞口冒出時，立刻點牠。不要打老師，打到扣 2 分。空洞不扣分。",
  },
  diff: {
    name: "找不同",
    stat: "intellect",
    normal: 4,
    excellent: 5,
    unit: " 處",
    instructions:
      "60 秒內找出兩張圖的 5 處不同。點任一張圖都可以。點錯要等 1 秒，且會影響評級。",
  },
  catch: {
    name: "接水果",
    stat: "fitness",
    normal: 20,
    excellent: 30,
    unit: " 個",
    maxMisses: 5,
    instructions:
      "左右拖動籃子接水果。30 秒內漏接最多 5 個，接到炸彈、腐爛水果或雜物會扣 2 分。",
  },
  stack: {
    name: "疊疊樂",
    stat: "charm",
    normal: 10,
    excellent: 15,
    unit: " 層",
    instructions:
      "對準下方的積木時點一下放下。凸出的部分會切掉，完全疊空或到 60 秒就結束。",
  },
} as const;

export type Minigame = keyof typeof minigames;
export const minigameIds = Object.keys(minigames) as Minigame[];
export const minigameTiers = ["未達", "普通", "優秀"] as const;
export type RoundScore = { score: number; elapsedMs?: number; misses?: number };

export const memoryMismatchMs = 2000;
export const penalizeScore = (score: number, penalty: number) =>
  Math.max(0, score - penalty);

export function rhythmAccuracy(hits: number, beats: number, stray: number) {
  return Math.round((1000 * hits) / (beats + stray)) / 10;
}

export function whackPoints(score: number, teacher: boolean) {
  return teacher ? penalizeScore(score, 2) : score + 1;
}

export function catchPoints(score: number, junk: boolean) {
  return junk ? penalizeScore(score, 2) : score + 1;
}

export function pickSchoolMinigame(last?: Minigame, random = Math.random) {
  const available = minigameIds.filter((game) => game !== last);
  return available[Math.floor(random() * available.length)];
}

export function minigameTier(
  game: Minigame,
  result: RoundScore,
): (typeof minigameTiers)[number] {
  const { normal, excellent } = minigames[game];
  if (game === "memory") {
    const seconds = (result.elapsedMs ?? Infinity) / 1000;
    if (result.score < 8 || seconds > normal) return "未達";
    return seconds <= excellent ? "優秀" : "普通";
  }
  if (
    game === "catch" &&
    (result.misses ?? Infinity) > minigames.catch.maxMisses
  )
    return "未達";
  if (game === "diff") {
    const misses = result.misses ?? Infinity;
    if (result.score >= excellent && misses <= 1) return "優秀";
    return result.score >= normal && misses <= 3 ? "普通" : "未達";
  }
  if (result.score >= excellent) return "優秀";
  return result.score >= normal ? "普通" : "未達";
}

const rewards = {
  優秀: { stat: 18, cash: 600 },
  普通: { stat: 12, cash: 400 },
  未達: { stat: 3, cash: 100 },
};

export function settleMinigame(save: Save, game: Minigame, result: RoundScore) {
  const tier = minigameTier(game, result);
  const reward = rewards[tier];
  const multiplier =
    save.stage === "university" && save.major === "art"
      ? majorTuning.artReward
      : 1;
  const target = minigames[game].stat;
  const stat = Math.min(
    9999 - save.stats[target],
    Math.round(boostActivityReward(save, reward.stat) * multiplier),
  );
  const cash = Math.round(boostActivityReward(save, reward.cash) * multiplier);
  return {
    tier,
    stat,
    cash,
    save: {
      ...save,
      cash: save.cash + cash,
      stats: { ...save.stats, [target]: save.stats[target] + stat },
      minigames: [
        ...save.minigames,
        { stage: save.stage, game, ...result, tier },
      ],
    },
  };
}

function shuffle<T>(items: T[], random: () => number) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function memoryDeck(random = Math.random) {
  return shuffle(
    Array.from({ length: 16 }, (_, i) => (i % 8) + 1),
    random,
  );
}

export function mathQuestion(random = Math.random) {
  const integer = (max: number) => 1 + Math.floor(random() * max);
  const operation = integer(3);
  // A minimum answer of 4 leaves room for three lower choices with a gap.
  const a =
    operation === 2 ? 4 + integer(16) : 1 + integer(operation === 3 ? 8 : 19);
  const b =
    operation === 2 ? integer(a - 4) : 1 + integer(operation === 3 ? 8 : 19);
  const answer = operation === 1 ? a + b : operation === 2 ? a - b : a * b;
  const lowerCount = integer(4) - 1;
  const upperCount = 3 - lowerCount;
  const lower = shuffle(
    Array.from({ length: Math.min(answer, 10) }, (_, i) => answer - i - 1),
    random,
  );
  const upper = shuffle(
    Array.from({ length: 10 }, (_, i) => answer + i + 1),
    random,
  );
  // Reserve one wrong answer at least four away so the set always has a gap.
  const gapSide = upperCount > 0 ? upper : lower;
  const [gap] = gapSide.splice(
    gapSide.findIndex((option) => Math.abs(option - answer) >= 4),
    1,
  );
  const options = [
    answer,
    gap,
    ...lower.slice(0, lowerCount - Number(gapSide === lower)),
    ...upper.slice(0, upperCount - Number(gapSide === upper)),
  ];
  return {
    prompt: `${a} ${["＋", "−", "×"][operation - 1]} ${b} ＝ ?`,
    answer,
    options: shuffle(options, random),
  };
}
