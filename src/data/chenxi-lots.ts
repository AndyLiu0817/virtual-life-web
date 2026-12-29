import type { Element } from "./beasts";
import { districts } from "./chenxi-board";

// 暫定，待 Andy 試玩後調整。
export const chenxiLots = {
  investLevels: 2, // 每次投資駐守靈獸提升的等級
  investBase: 2000, // 投資基本費用
  investPerLevel: 400, // 費用再加目前等級 × 此值
  occupyLevel: 1 as const, // 免費佔領後的街區等級
  signboardDividendRate: 0.1, // 招牌店讓該區過路費股票分紅再加 10%
  signboardShareRate: 0.02, // 每回合招牌店依持股與股價發放的紅利
  signboardRegen: 1, // 招牌店每回合恢復駐守靈獸 HP 的比例（1＝回滿）
  signboardCardBoost: 1.2, // 招牌店讓該區屬性戰鬥卡傷害 ×1.2
} as const;

export const districtElements = {
  晨光西町: "木",
  書香街: "土",
  老港埕: "水",
  星光夜市: "火",
  天星商圈: "雷",
} as const satisfies Record<(typeof districts)[number]["name"], Element>;

export const stationInvestCost = (level: number) =>
  chenxiLots.investBase + chenxiLots.investPerLevel * level;

export const signboardCost = (price: number) => price;
