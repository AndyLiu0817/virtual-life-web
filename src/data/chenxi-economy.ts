import { cardPrices, mapCardPrices } from "./card-grades";
// 暫定，待 Andy 確認。其餘數值來自企劃 §4～§7、§12。
export const chenxiEvent = {
  deityChance: 0.15, // 沿用第一版
  multiplier: 2, // 暫定：晨曦市事件金額、四維倍率
  cash: { good: [900, 2400], bad: [200, 600] }, // 暫定
  stat: { good: [10, 20], bad: [8, 15] }, // 暫定
  experience: 5, // 暫定
  jobBonus: 5, // 暫定
  jobStat: {
    老師: "intellect",
    美容師: "charm",
    偶像: "charm",
    記者: "morality",
  },
} as const;

export const shopItems = {
  lunchbox: { name: "便當", price: 500, heal: 0.3 },
  beefnoodle: { name: "牛肉麵", price: 1500, heal: 1 },
  beastSnack: { name: "靈獸零食", price: 800, heal: 0.5, enabled: false }, // 暫定：靈獸 HP 可跨戰鬥保留後再上架
  beastFeast: { name: "靈獸大餐", price: 3000, heal: 1, enabled: false },
  energyDrink: { name: "提神飲料", price: 1000, fitness: 5, perTurn: 1 },
} as const;
const heroLevels = [
  { bonus: 0.1, price: 3000 },
  { bonus: 0.2, price: 15000 },
  { bonus: 0.35, price: 40000 },
] as const;
export const heroGear = {
  weapon: { name: "武器", levels: heroLevels },
  armor: { name: "防具", levels: heroLevels },
} as const;
const beastLevels = [
  { bonus: 0.1, price: 2000 },
  { bonus: 0.2, price: 10000 },
  { bonus: 0.3, price: 25000 },
] as const;
export const beastGear = {
  claw: { name: "爪套", stat: "attack", label: "攻擊", levels: beastLevels },
  plate: { name: "護甲", stat: "defense", label: "防禦", levels: beastLevels },
  bell: { name: "羽鈴", stat: "speed", label: "速度", levels: beastLevels },
} as const;
export const battleGachaPrice = 2500;
export const shopCards = {
  count: 6,
  price: cardPrices,
  mapPrice: mapCardPrices,
} as const;
export const shopDiscount = {
  門市: { kind: "all", rate: 0.9 },
  護理師: { kind: "heal", rate: 0.8 },
  廚師: { kind: "heroGear", rate: 0.8 },
  造型師: { kind: "beastGear", rate: 0.8 },
} as const;
export const gearBoostJob = { 修護技工: 0.05 }; // 暫定：增加百分點
export const sellRate = 0.5;
export const shopRules = {
  buyRounding: Math.round, // 暫定：折後四捨五入
  sellRounding: Math.floor, // 暫定：原價計算後無條件捨去
  autoEquipHigher: true, // 暫定：購買後自動換上更高級的主角裝備
  // 暫定：每訪獨立洗牌、同一批卡片不重複，只收購閒置裝備。
} as const;
export const playerTollMultiplier = 3;

export const chenxiStation = {
  tollPerLevel: 100,
  valuePerLevel: 1000,
  debugLevel: 5,
  debugXp: 0,
} as const;
