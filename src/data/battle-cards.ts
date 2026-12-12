import type { Element } from "./beasts";
import { battleTuning } from "./battle-tuning";

export const battleCards = {
  power: {
    name: "力量加倍",
    description: "本場攻擊 ×2",
    element: "火",
    rarity: "稀有",
  },
  berserk: {
    name: "狂化",
    description: "本場攻擊 +50%、防禦 −30%",
    element: "火",
    rarity: "稀有",
  },
  critical: {
    name: "暴擊",
    description: "下一次攻擊 ×1.5",
    element: "火",
    rarity: "普通",
  },
  firstaid: {
    name: "急救包",
    description: "回 50% HP",
    element: "水",
    rarity: "普通",
  },
  allheal: {
    name: "全體回復",
    description: "回復主角 30% HP",
    element: "水",
    rarity: "稀有",
  },
  drain: {
    name: "吸血",
    description: "本場主角造成傷害的 30% 回血",
    element: "水",
    rarity: "稀有",
  },
  initiative: {
    name: "先手",
    description: "本場主角永遠先出手",
    element: "木",
    rarity: "普通",
  },
  dodge: {
    name: "閃避",
    description: "躲掉對手下一次攻擊",
    element: "木",
    rarity: "普通",
  },
  combo: {
    name: "連擊",
    description: "本回合以主角攻擊力連續攻擊兩次",
    element: "木",
    rarity: "稀有",
  },
  resonance: {
    name: "靈能共鳴",
    description: "主力靈獸立刻用屬性技合擊一次，保留自動助攻",
    element: "木",
    rarity: "傳說",
  },
  seal: {
    name: "封印",
    description: "對手下一次行動只能使用基本招式",
    element: "雷",
    rarity: "普通",
  },
  charge: {
    name: "萬用卡",
    description: "算 1 張任何屬性，用來湊同屬性的 2 張連鎖或 3 張必殺",
    element: "雷",
    rarity: "傳說",
  },
  scan: {
    name: "弱點看破",
    description: "對手防禦減半，持續三回合",
    element: "雷",
    rarity: "稀有",
  },
  wall: {
    name: "鐵壁",
    description: "本場防禦 ×2",
    element: "土",
    rarity: "稀有",
  },
  escape: {
    name: "逃脫",
    description: "平常戰直接撤退：不算輸、沒有獎勵、HP 不變",
    element: "土",
    rarity: "普通",
  },
  swap: {
    name: "換手",
    description: "魔王戰不耗回合切換靈獸",
    element: "土",
    rarity: "普通",
  },
} satisfies Record<
  string,
  {
    name: string;
    description: string;
    element: Element;
    rarity: "普通" | "稀有" | "傳說";
  }
>;
export type CardId = keyof typeof battleCards;
export const cardIds = Object.keys(battleCards) as CardId[];
export const isCardId = (id: string): id is CardId =>
  Object.hasOwn(battleCards, id);

export function drawBattleCard(random = Math.random) {
  const roll = random();
  const rarity =
    roll < battleTuning.commonChance
      ? "普通"
      : roll < battleTuning.rareThreshold
        ? "稀有"
        : "傳說";
  const pool = cardIds.filter((id) => battleCards[id].rarity === rarity);
  return pool[Math.floor(random() * pool.length)];
}
