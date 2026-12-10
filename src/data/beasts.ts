import { beastGrowth, type BeastStat } from "./beast-growth";

import { specialBeasts } from "./special-beasts";
import { bossTuning } from "./boss-tuning";

export const elementColors = {
  火: "#e8613a",
  水: "#3a8de8",
  木: "#4caf50",
  雷: "#f2c230",
  土: "#a07040",
  傳說: bossTuning.legendary.color,
};
export type Element = keyof typeof elementColors;

export const beasts = {
  ...specialBeasts,
  shuoxin: {
    names: ["爍芯", "炎弧", "赫輪"],
    element: "火",
    hp: 28,
    attack: 14,
    defense: 7,
    speed: 12,
    basic: { name: "芯光一擊", powers: [1.0, 1.2, 1.4] },
    skill: { name: "赫閃", powers: [1.3, 1.5, 1.8] },
    role: "主力候補・高攻擊",
  },
  mingzhu: {
    names: ["溟珠", "澄幕", "瀚澄"],
    element: "水",
    hp: 36,
    attack: 10,
    defense: 14,
    speed: 8,
    basic: { name: "珠拍", powers: [1.0, 1.2, 1.4] },
    skill: { name: "幕守", powers: [1.2, 1.4, 1.6] },
    role: "主力候補・高防禦與 HP",
  },
  qinglv: {
    names: ["青縷", "翠脈", "碧絡"],
    element: "木",
    hp: 26,
    attack: 12,
    defense: 8,
    speed: 16,
    basic: { name: "縷擊", powers: [1.0, 1.2, 1.4] },
    skill: { name: "脈鳴", powers: [1.3, 1.5, 1.8] },
    role: "主力候補・高速度",
  },
  nixin: {
    names: ["霓芯", "虹灼", "霄霓"],
    element: "火",
    hp: 24,
    attack: 15,
    defense: 6,
    speed: 15,
    basic: { name: "芯碰", powers: [1.0, 1.2, 1.4] },
    skill: { name: "霓升", powers: [1.4, 1.6, 2.0] },
    role: "爆發、偏速度",
  },
  boleng: {
    names: ["波稜", "銀漪", "霜漪"],
    element: "水",
    hp: 26,
    attack: 12,
    defense: 8,
    speed: 15,
    basic: { name: "稜點", powers: [1.0, 1.2, 1.4] },
    skill: { name: "漪刺", powers: [1.3, 1.5, 1.7] },
    role: "速度與牽制",
  },
  dieyin: {
    names: ["疊蔭", "森輪", "玄嶂"],
    element: "木",
    hp: 34,
    attack: 14,
    defense: 11,
    speed: 7,
    basic: { name: "蔭墩", powers: [1.1, 1.3, 1.5] },
    skill: { name: "輪息", powers: [1.3, 1.5, 1.8] },
    role: "厚實",
  },
  shanleng: {
    names: ["閃稜", "雷環", "霆冕"],
    element: "雷",
    hp: 27,
    attack: 15,
    defense: 8,
    speed: 15,
    basic: { name: "稜衝", powers: [1.0, 1.2, 1.4] },
    skill: { name: "環雷", powers: [1.3, 1.5, 1.8] },
    role: "高攻擊與速度",
  },
  qingmang: {
    names: ["青芒", "電絡", "霆絡"],
    element: "雷",
    hp: 25,
    attack: 13,
    defense: 7,
    speed: 16,
    basic: { name: "芒擊", powers: [1.0, 1.2, 1.4] },
    skill: { name: "絡電", powers: [1.2, 1.4, 1.7] },
    role: "先手、偏牽制",
  },
  zhiyuan: {
    names: ["埴圓", "壘晶", "岩幕"],
    element: "土",
    hp: 32,
    attack: 9,
    defense: 16,
    speed: 6,
    basic: { name: "圓碰", powers: [1.0, 1.2, 1.4] },
    skill: { name: "覆幕", powers: [1.2, 1.4, 1.6] },
    role: "高防禦",
  },
  yuanxin: {
    names: ["垣芯", "坊晶", "鎮闕"],
    element: "土",
    hp: 30,
    attack: 13,
    defense: 15,
    speed: 5,
    basic: { name: "垣踏", powers: [1.1, 1.3, 1.5] },
    skill: { name: "闕鎮", powers: [1.3, 1.5, 1.8] },
    role: "高防禦與攻擊",
  },
} satisfies Record<
  string,
  {
    names: readonly string[];
    element: Element;
    hp: number;
    attack: number;
    defense: number;
    speed: number;
    basic: { name: string; powers: readonly number[] };
    skill: { name: string; powers: readonly number[] };
    role: string;
  }
>;

export type BeastId = keyof typeof beasts;
export const starters = ["shuoxin", "mingzhu", "qinglv"] as const;
export const isBeastId = (id: string): id is BeastId =>
  Object.hasOwn(beasts, id);
export const isPlayerBeast = (id: string): id is BeastId =>
  isBeastId(id) && id !== "lieleng" && id !== "zhangmu";
export const hasEvolution = (id: BeastId) => beasts[id].names.length > 1;
export const beastRank = (level: number, id?: BeastId) =>
  id && !hasEvolution(id)
    ? 0
    : beastGrowth.evolveLevels.filter((threshold) => level >= threshold).length;

export function beastStats(id: BeastId, level: number) {
  const beast = beasts[id];
  const rank = beastRank(level, id);
  const grow = (stat: BeastStat) => {
    const value = beast[stat];
    if (id === "xishu") {
      const { level: entryLevel, growth } = bossTuning.legendary;
      return Math.round(
        (value * (1 + growth * (level - 1))) / (1 + growth * (entryLevel - 1)),
      );
    }
    if (!hasEvolution(id)) return value;
    const base = Math.round(value * (1 + 0.1 * (level - 1)));
    return beastGrowth.strong[id].includes(stat)
      ? base + rank * Math.round(value * beastGrowth.evolutionBoost)
      : base;
  };
  return {
    ...beast,
    name: beast.names[rank],
    hp: grow("hp"),
    attack: grow("attack"),
    defense: grow("defense"),
    speed: grow("speed"),
  };
}
