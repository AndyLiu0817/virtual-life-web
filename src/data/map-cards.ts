import type { CardGrade } from "./card-grades";
export const mapCardCategories = ["移動", "陷害", "防禦"] as const;
export type MapCardCategory = (typeof mapCardCategories)[number];
export const mapCards = {
  swiftshoes: {
    id: "swiftshoes",
    name: "順風鞋",
    category: "移動",
    grade: "D",
    short: "步數＋3",
    description: "這回合擲骰後步數 +3。",
  },
  twinroll: {
    id: "twinroll",
    name: "雙擲",
    category: "移動",
    grade: "C",
    short: "擲兩挑一",
    description: "這回合擲兩次骰，挑其中一次的點數。",
  },
  fixeddice: {
    id: "fixeddice",
    name: "定心骰",
    category: "移動",
    grade: "A",
    short: "自選步數",
    description: "不擲骰，直接指定走 2～12 步。",
  },
  backtrack: {
    id: "backtrack",
    name: "回頭路",
    category: "移動",
    grade: "D",
    short: "倒著走",
    description: "這回合擲骰後倒著走，不領起點效果。",
  },
  extraturn: {
    id: "extraturn",
    name: "再來一輪",
    category: "移動",
    grade: "SSS",
    short: "多擲一次",
    description: "落地結算後再擲一次骰多走一段，第二次落地也結算。",
  },
  backdoor: {
    id: "backdoor",
    name: "巷弄暗門",
    category: "移動",
    grade: "B",
    short: "傳到職業格",
    description: "取代擲骰，傳到任一職業格並結算。",
  },
  homing: {
    id: "homing",
    name: "歸巢",
    category: "移動",
    grade: "C",
    short: "回到起點",
    description: "取代擲骰，回到起點（不領起點獎勵）。",
  },
  metropass: {
    id: "metropass",
    name: "通勤月票",
    category: "移動",
    grade: "C",
    short: "傳到捷運站",
    description: "取代擲骰，傳到前進方向最近的捷運站。",
  },
  freeze: {
    id: "freeze",
    name: "凍結",
    category: "陷害",
    grade: "S",
    short: "影停一回合",
    description: "影下一回合不能移動、不能出牌。",
  },
  snatch: {
    id: "snatch",
    name: "搶牌",
    category: "陷害",
    grade: "A",
    short: "搶影一張牌",
    description: "隨機拿走影一張地圖卡放進自己手牌。",
  },
  burn: {
    id: "burn",
    name: "燒牌",
    category: "陷害",
    grade: "D",
    short: "影丟一張牌",
    description: "隨機讓影丟掉一張地圖卡。",
  },
  closure: {
    id: "closure",
    name: "停業令",
    category: "陷害",
    grade: "B",
    short: "停收3回合",
    description: "指定影的一個街區，3 回合不收過路費。",
  },
  rentup: {
    id: "rentup",
    name: "漲房租",
    category: "陷害",
    grade: "B",
    short: "過路費×2",
    description: "影下一次付給你的過路費 ×2。",
  },
  lost: {
    id: "lost",
    name: "迷路",
    category: "陷害",
    grade: "C",
    short: "影倒退3格",
    description: "影立刻倒退 3 格，不結算落點。",
  },
  audit: {
    id: "audit",
    name: "查稅",
    category: "陷害",
    grade: "A",
    short: "收稅10%",
    description: "影繳出現金的 10%（上限 NT$20,000）。",
  },
  poach: {
    id: "poach",
    name: "挖角",
    category: "陷害",
    grade: "A",
    short: "影降一級",
    description: "影的職級 −1，有 40% 機率失敗。",
  },
  beastaway: {
    id: "beastaway",
    name: "靈獸出走",
    category: "陷害",
    grade: "S",
    short: "帶走駐守靈獸",
    description: "指定對手一塊街區，帶走駐守在那裡的靈獸。",
  },
  bearrumor: {
    id: "bearrumor",
    name: "利空傳聞",
    category: "陷害",
    grade: "SS",
    short: "股價−20%",
    description: "指定一支股票立即下跌 20%。",
  },
  shield: {
    id: "shield",
    name: "防護罩",
    category: "防禦",
    grade: "B",
    short: "主動防護一次",
    description: "打出後張開防護罩，擋下下一次對你的卡片攻擊。",
  },
  mirror: {
    id: "mirror",
    name: "反彈鏡",
    category: "防禦",
    grade: "SS",
    short: "陷害彈回",
    description: "把那張陷害卡原樣彈回出牌者。",
  },
  waiver: {
    id: "waiver",
    name: "免付令",
    category: "防禦",
    grade: "B",
    short: "免付過路費",
    description: "免付一次過路費。",
  },
  insurance: {
    id: "insurance",
    name: "保險單",
    category: "防禦",
    grade: "C",
    short: "損失減半",
    description: "下一次現金損失減半。",
  },
  lawyer: {
    id: "lawyer",
    name: "律師函",
    category: "防禦",
    grade: "A",
    short: "擋強制收購",
    description: "擋下一次對你街區的強制收購。",
  },
  beastcharm: {
    id: "beastcharm",
    name: "靈獸護符",
    category: "防禦",
    grade: "D",
    short: "擋靈獸出走",
    description: "擋下一次針對你駐守靈獸的「靈獸出走」。",
  },
} satisfies Record<
  string,
  {
    id: string;
    name: string;
    category: MapCardCategory;
    grade: CardGrade;
    short: string;
    description: string;
  }
>;
export type MapCardId = keyof typeof mapCards;
export const mapCardIds = Object.keys(mapCards) as MapCardId[];
export const isMapCardId = (id: string): id is MapCardId =>
  Object.hasOwn(mapCards, id);
