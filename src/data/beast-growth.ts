import type { BeastId } from "./beasts";

export const beastStatLabels = {
  hp: "HP",
  attack: "攻擊",
  defense: "防禦",
  speed: "速度",
} as const;
export type BeastStat = keyof typeof beastStatLabels;
export const beastStatKeys = Object.keys(beastStatLabels) as BeastStat[];

const strong: Record<BeastId, readonly BeastStat[]> = {
  shuoxin: ["attack", "speed"],
  mingzhu: ["hp", "defense"],
  qinglv: ["speed", "attack"],
  nixin: ["speed", "attack"],
  boleng: ["speed", "attack"],
  dieyin: ["hp", "attack"],
  shanleng: ["attack", "speed"],
  qingmang: ["speed", "attack"],
  zhiyuan: ["defense", "hp"],
  yuanxin: ["attack", "defense"],
  xishu: [],
  lieleng: [],
  zhangmu: [],
};

export const beastGrowth = {
  passStartLevels: 1,
  evolutionBoost: 0.15,
  evolveLevels: [10, 20],
  strong,
} as const;
