import type { Element } from "./beasts";
import type { CardGrade } from "./card-grades";
const resonanceCard = (name: string, element: Exclude<Element, "傳說">) =>
  ({
    name,
    element,
    grade: "S",
    short: "靈獸合擊",
    description: "靈獸立刻合擊一次（同屬性靈獸更強）",
  }) as const;
const resonanceCards = {
  resonance: resonanceCard("靈能共鳴", "木"),
  resonance_fire: resonanceCard("炎能共鳴", "火"),
  resonance_water: resonanceCard("潮能共鳴", "水"),
  resonance_earth: resonanceCard("岩能共鳴", "土"),
  resonance_thunder: resonanceCard("雷能共鳴", "雷"),
};
const basicAttack = (element: Exclude<Element, "傳說">) =>
  ({
    name: "一般攻擊",
    element,
    grade: "D",
    short: "打1次",
    description: "普通的一擊，沒有其他效果",
  }) as const;
const basicAttacks = {
  basic_fire: basicAttack("火"),
  basic_water: basicAttack("水"),
  basic_wood: basicAttack("木"),
  basic_earth: basicAttack("土"),
  basic_thunder: basicAttack("雷"),
};
export const basicAttackIds = [
  "basic_fire",
  "basic_water",
  "basic_wood",
  "basic_earth",
  "basic_thunder",
] as const satisfies readonly (keyof typeof basicAttacks)[];
export const isBasicAttack = (id: string): id is keyof typeof basicAttacks =>
  Object.hasOwn(basicAttacks, id);
export const resonanceIds = Object.keys(
  resonanceCards,
) as (keyof typeof resonanceCards)[];
export const isResonance = (id: string): id is keyof typeof resonanceCards =>
  Object.hasOwn(resonanceCards, id);
const ownedCards = {
  power: {
    name: "力量加倍",
    element: "火",
    grade: "A",
    short: "攻×2",
    description: "本場攻擊 ×2",
  },
  berserk: {
    name: "狂化",
    element: "火",
    grade: "C",
    short: "攻+50%",
    description: "本場攻擊 +50%、防禦 −30%",
  },
  critical: {
    name: "暴擊",
    element: "火",
    grade: "D",
    short: "攻×1.5",
    description: "下一次攻擊 ×1.5",
  },
  firstaid: {
    name: "急救包",
    element: "水",
    grade: "B",
    short: "回50%",
    description: "回 50% HP",
  },
  allheal: {
    name: "全體回復",
    element: "水",
    grade: "C",
    short: "回30%",
    description: "回復主角 30% HP",
  },
  drain: {
    name: "吸血",
    element: "水",
    grade: "B",
    short: "吸30%",
    description: "造成傷害的 30% 回血",
  },
  initiative: {
    name: "先手",
    element: "木",
    grade: "D",
    short: "先出手",
    description: "本場主角永遠先出手",
  },
  dodge: {
    name: "閃避",
    element: "木",
    grade: "C",
    short: "躲一次",
    description: "躲掉對手下一次攻擊",
  },
  combo: {
    name: "連擊",
    element: "木",
    grade: "B",
    short: "攻兩次",
    description: "本回合連續攻擊兩次",
  },
  ...resonanceCards,
  seal: {
    name: "封印",
    element: "雷",
    grade: "C",
    short: "封印一次",
    description: "對手下次只能用基本招式",
  },
  charge: {
    name: "萬用卡",
    element: "雷",
    grade: "SS",
    short: "萬用屬性",
    description: "算 1 張任何屬性",
  },
  scan: {
    name: "弱點看破",
    element: "雷",
    grade: "A",
    short: "敵防減半",
    description: "對手防禦減半 3 回合",
  },
  wall: {
    name: "鐵壁",
    element: "土",
    grade: "A",
    short: "防×2",
    description: "本場防禦 ×2",
  },
  escape: {
    name: "逃脫",
    element: "土",
    grade: "D",
    short: "撤退",
    description: "平常戰直接撤退",
  },
  swap: {
    name: "換手",
    element: "土",
    grade: "C",
    short: "魔王戰限定",
    description: "魔王戰不耗回合切換靈獸",
  },
  spark: {
    name: "星火",
    element: "火",
    grade: "D",
    short: "立刻攻擊",
    description: "立刻以攻擊力打 1 次",
  },
  scorch: {
    name: "灼痕",
    element: "火",
    grade: "C",
    short: "敵防−30%",
    description: "對手防禦 −30%，3 回合",
  },
  blaze: {
    name: "爆燃",
    element: "火",
    grade: "S",
    short: "重擊×3",
    description: "立刻打 1 次 ×3，自己防禦 ×0.7",
  },
  spring: {
    name: "清泉",
    element: "水",
    grade: "D",
    short: "回15%",
    description: "回復 15% HP",
  },
  tideguard: {
    name: "潮盾",
    element: "水",
    grade: "B",
    short: "防×1.5",
    description: "本場防禦 ×1.5",
  },
  fullmoon: {
    name: "滿月潮",
    element: "水",
    grade: "A",
    short: "回60%閃避",
    description: "回復 60% HP，並躲掉下一次攻擊",
  },
  vines: {
    name: "藤纏",
    element: "木",
    grade: "C",
    short: "敵速−30%",
    description: "對手速度 −30%，3 回合",
  },
  galestep: {
    name: "疾風步",
    element: "木",
    grade: "B",
    short: "先手＋閃避",
    description: "本回合先出手並躲掉下一次攻擊",
  },
  worldtree: {
    name: "世界樹",
    element: "木",
    grade: "S",
    short: "回25%吸血",
    description: "回復 25% HP，本場吸血 +30%",
  },
  rockskin: {
    name: "岩皮",
    element: "土",
    grade: "D",
    short: "防×1.3",
    description: "本場防禦 ×1.3",
  },
  unyield: {
    name: "不屈",
    element: "土",
    grade: "A",
    short: "不倒一次",
    description: "致命傷害時以 1 HP 存活（每場一次）",
  },
  earthward: {
    name: "地脈守護",
    element: "土",
    grade: "SS",
    short: "防×2.5",
    description: "本場防禦 ×2.5，並躲掉下一次攻擊",
  },
  paralyze: {
    name: "麻痺",
    element: "雷",
    grade: "B",
    short: "封印＋減速",
    description: "封印一次，並敵速 −30%、3 回合",
  },
  thunderrush: {
    name: "雷鳴加速",
    element: "雷",
    grade: "A",
    short: "攻×1.3先手",
    description: "本場攻擊 ×1.3，本回合先出手",
  },
  judgment: {
    name: "天雷審判",
    element: "雷",
    grade: "SSS",
    short: "重擊×4",
    description: "立刻打 1 次 ×4，並破防 60%、3 回合",
  },
} satisfies Record<
  string,
  {
    name: string;
    element: Exclude<Element, "傳說">;
    grade: CardGrade;
    short: string;
    description: string;
  }
>;
export const battleCards = { ...ownedCards, ...basicAttacks };
export type OwnedCardId = keyof typeof ownedCards;
export type CardId = keyof typeof battleCards;
export const cardIds = Object.keys(ownedCards) as OwnedCardId[];
export const isCardId = (id: string): id is OwnedCardId =>
  Object.hasOwn(ownedCards, id);
