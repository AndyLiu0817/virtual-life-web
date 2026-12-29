// 對手個性、捷運任選站與股市快訊。標「暫定」的值待 Andy 試玩後調整。
export const rivalPersonalityIds = ["stock", "land", "trap"] as const;
export type RivalPersonalityId = (typeof rivalPersonalityIds)[number];

export const rivalPersonalities = {
  stock: {
    id: "stock",
    name: "炒股型",
    reserve: 12000, // 暫定：買地後多留現金炒股
    buildReserve: 16000,
    buyoutReserve: 16000,
    buyoutChance: 0.3,
    stockBudgetRate: 0.5,
    stockBuyAtOrBelow: 100,
    stockSellAtOrAbove: 115,
    trapChanceBehind: 0.35,
    trapChanceAhead: 0.12,
    trapCooldown: 2,
    shopThreshold: 22000,
  },
  land: {
    id: "land",
    name: "搶地型",
    reserve: 5000, // 與現行影的買地保留現金相同
    buildReserve: 10000,
    buyoutReserve: 10000,
    buyoutChance: 0.5,
    stockBudgetRate: 0.3,
    stockBuyAtOrBelow: 90,
    stockSellAtOrAbove: 120,
    trapChanceBehind: 0.6,
    trapChanceAhead: 0.25,
    trapCooldown: 1,
    shopThreshold: 15000,
  },
  trap: {
    id: "trap",
    name: "陷害型",
    reserve: 8000,
    buildReserve: 14000,
    buyoutReserve: 12000,
    buyoutChance: 0.4,
    stockBudgetRate: 0.2,
    stockBuyAtOrBelow: 85,
    stockSellAtOrAbove: 125,
    trapChanceBehind: 0.85,
    trapChanceAhead: 0.5,
    trapCooldown: 0,
    shopThreshold: 12000,
  },
} as const;

export const chenxiRival = {
  personality: "land" as RivalPersonalityId, // 晨曦市的影：搶地型
  intentLabel: "影的意圖",
  handRevealTurns: 1, // 暫定：事件揭露手牌持續到該回合結束
  newsInterval: 4, // 暫定：覺醒後每 4 回合一則股市快訊
  newsToastMs: 4200,
} as const;

export const chenxiMetro = {
  fare: 2000, // 暫定：任選站或街區的車資
} as const;
