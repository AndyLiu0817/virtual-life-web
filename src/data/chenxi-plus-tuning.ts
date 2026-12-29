/** Tunables for minigame stakes/streaks, New Game+, and idle preload. */
export const chenxiPlusTuning = {
  minigame: {
    stakeCash: 2000,
    successTier: "S",
    rewardMultiplier: 2,
    streakBonusPer: 0.15,
    streakBonusMax: 0.6,
  },
  ngPlus: {
    statInherit: 0.25,
    limitedTurns: 45,
  },
  preload: {
    idleTimeoutMs: 2500,
    fallbackDelayMs: 240,
    batchSize: 6,
  },
} as const;

export const chenxiCosmetics = {
  "cosmetic-ngplus": {
    name: "前世印記",
    description: "完成一次二週目晨曦市",
  },
  "cosmetic-job-lock": {
    name: "限定職章",
    description: "以限定職業完成二週目",
  },
  "cosmetic-turn-limit": {
    name: "短途旅人",
    description: "以限定回合完成二週目",
  },
  "cosmetic-collector": {
    name: "圖鑑旅人",
    description: "二週目通關且職業圖鑑過半",
  },
} as const;

export type ChenxiCosmeticId = keyof typeof chenxiCosmetics;
