export const stockIds = [
  "chenguang",
  "shuxiang",
  "laogang",
  "xingguang",
  "tianxing",
] as const;
export type StockId = (typeof stockIds)[number];

export const stocks = [
  { id: "chenguang", name: "晨光西町", districtIndex: 0 },
  { id: "shuxiang", name: "書香街", districtIndex: 1 },
  { id: "laogang", name: "老港埕", districtIndex: 2 },
  { id: "xingguang", name: "星光夜市", districtIndex: 3 },
  { id: "tianxing", name: "天星商圈", districtIndex: 4 },
] as const;

export const chenxiStocks = {
  openPrice: 100,
  totalShares: 1000,
  tradeUnit: 10,
  priceFloor: 10,
  feeRate: 0.01,
  feeRateAccountant: 0.005,
  feeRateProgrammer: 0,
  randomSwing: 0.1,
  volumeStepShares: 100,
  volumeStepPct: 0.03,
  volumeCap: 0.15,
  upgradeBoost: 0.05,
  eventSwing: 0.2,
  eventChance: 0.25,
  newsInterval: 4,
  majorityShares: 500,
  dividendRate: 0.1,
  shadowBuyAtOrBelow: 90,
  shadowSellAtOrAbove: 120,
  shadowBudgetRate: 0.3,
  historyLimit: 60,
} as const;

export const stockNews = {
  good: [
    "{區}傳出大型活動將在這裡舉辦，人潮一下子多了起來。",
    "{區}的店家業績亮眼，投資人搶著買進。",
  ],
  bad: [
    "{區}傳出整修封路，生意一落千丈。",
    "{區}的熱門店家被爆出衛生問題，客人少了一大半。",
  ],
} as const;
