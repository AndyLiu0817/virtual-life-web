import { battleTuning } from "./battle-tuning";

export type EffectKind =
  | "heal"
  | "guard"
  | "reflect"
  | "weaken"
  | "slow"
  | "break"
  | "boost"
  | "survive"
  | "leech"
  | "assist"
  | "dodge"
  | "priority";
export interface SpecialEffect {
  kind: EffectKind;
  amount?: number;
  turns?: number;
  below?: number;
}
export interface Special {
  name: string;
  power: number;
  description: string;
  effects: readonly SpecialEffect[];
  hits?: number;
  fixedCritical?: boolean;
  lowHpPower?: number;
}

export function specialHitPower(
  { power, lowHpPower, hits = 1 }: Special,
  lowHp: boolean,
) {
  const strength = lowHp ? (lowHpPower ?? power) : power;
  return (strength * battleTuning.specialPowerScale) / hits;
}

export const jobCombat: Record<
  string,
  {
    attack: number;
    defense: number;
    specials: readonly [Special, Special, Special];
  }
> = {
  社會新鮮人: {
    attack: 1,
    defense: 1,
    specials: [
      { name: "拚命三郎", power: 3.5, description: "純傷害", effects: [] },
      {
        name: "熱血衝刺",
        power: 5.0,
        description: "增攻 +20%，2 回合",
        effects: [{ kind: "boost", amount: 0.2, turns: 2 }],
      },
      {
        name: "不屈鬥魂",
        power: 8.0,
        description: "保命 HP 1",
        effects: [{ kind: "survive" }],
      },
    ],
  },
  打工族: {
    attack: 1,
    defense: 1,
    specials: [
      { name: "拚命三郎", power: 3.5, description: "純傷害", effects: [] },
      {
        name: "熱血衝刺",
        power: 5.0,
        description: "增攻 +20%，2 回合",
        effects: [{ kind: "boost", amount: 0.2, turns: 2 }],
      },
      {
        name: "不屈鬥魂",
        power: 8.0,
        description: "保命 HP 1",
        effects: [{ kind: "survive" }],
      },
    ],
  },
  保全: {
    attack: 3,
    defense: 3,
    specials: [
      {
        name: "鎮暴盾擊",
        power: 3.0,
        description: "減傷 20%，1 回合",
        effects: [{ kind: "guard", amount: 0.2, turns: 1 }],
      },
      {
        name: "鐵壁防線",
        power: 5.0,
        description: "減傷 30%，2 回合",
        effects: [{ kind: "guard", amount: 0.3, turns: 2 }],
      },
      {
        name: "絕對守衛",
        power: 8.0,
        description: "減傷 40%，3 回合；反彈 20%，3 回合",
        effects: [
          { kind: "guard", amount: 0.4, turns: 3 },
          { kind: "reflect", amount: 0.2, turns: 3 },
        ],
      },
    ],
  },
  廚師: {
    attack: 4,
    defense: 2,
    specials: [
      { name: "爆炒烈焰", power: 3.5, description: "純傷害", effects: [] },
      {
        name: "旋風快刀",
        power: 6.0,
        description: "純傷害（兩段）",
        effects: [],
        hits: 2,
      },
      {
        name: "滿漢全席",
        power: 8.0,
        description: "回血 30%，立即",
        effects: [{ kind: "heal", amount: 0.3 }],
      },
    ],
  },
  門市: {
    attack: 2,
    defense: 2,
    specials: [
      {
        name: "限時特賣",
        power: 3.0,
        description: "降速 -30%，2 回合",
        effects: [{ kind: "slow", amount: 0.3, turns: 2 }],
      },
      {
        name: "買一送一",
        power: 5.5,
        description: "純傷害（兩段）",
        effects: [],
        hits: 2,
      },
      {
        name: "週年慶狂潮",
        power: 8.0,
        description: "破防 -25%，3 回合",
        effects: [{ kind: "break", amount: 0.25, turns: 3 }],
      },
    ],
  },
  倉管: {
    attack: 2,
    defense: 3,
    specials: [
      {
        name: "堆高機衝撞",
        power: 3.0,
        description: "破防 -15%，2 回合",
        effects: [{ kind: "break", amount: 0.15, turns: 2 }],
      },
      {
        name: "棧板壁壘",
        power: 5.0,
        description: "減傷 30%，2 回合",
        effects: [{ kind: "guard", amount: 0.3, turns: 2 }],
      },
      { name: "物流風暴", power: 9.5, description: "純傷害", effects: [] },
    ],
  },
  護理師: {
    attack: 2,
    defense: 3,
    specials: [
      {
        name: "急救處置",
        power: 2.5,
        description: "回血 20%，立即",
        effects: [{ kind: "heal", amount: 0.2 }],
      },
      {
        name: "緊急輸液",
        power: 4.0,
        description: "回血 30%，立即",
        effects: [{ kind: "heal", amount: 0.3 }],
      },
      {
        name: "生命奇蹟",
        power: 6.0,
        description: "回血 40%，立即；保命 HP 1",
        effects: [{ kind: "heal", amount: 0.4 }, { kind: "survive" }],
      },
    ],
  },
  助理: {
    attack: 2,
    defense: 2,
    specials: [
      {
        name: "加班地獄",
        power: 3.0,
        description: "降攻 -10%，2 回合",
        effects: [{ kind: "weaken", amount: 0.1, turns: 2 }],
      },
      {
        name: "行程轟炸",
        power: 5.0,
        description: "降速 -50%，2 回合",
        effects: [{ kind: "slow", amount: 0.5, turns: 2 }],
      },
      { name: "秘書長的怒火", power: 9.5, description: "純傷害", effects: [] },
    ],
  },
  工程助理: {
    attack: 3,
    defense: 2,
    specials: [
      { name: "鐵鎚敲擊", power: 3.5, description: "純傷害", effects: [] },
      {
        name: "鷹架突進",
        power: 5.0,
        description: "增攻 +20%，2 回合",
        effects: [{ kind: "boost", amount: 0.2, turns: 2 }],
      },
      {
        name: "工地總動員",
        power: 8.0,
        description: "破防 -25%，3 回合",
        effects: [{ kind: "break", amount: 0.25, turns: 3 }],
      },
    ],
  },
  空服員: {
    attack: 2,
    defense: 3,
    specials: [
      {
        name: "安全示範",
        power: 3.0,
        description: "減傷 20%，1 回合",
        effects: [{ kind: "guard", amount: 0.2, turns: 1 }],
      },
      {
        name: "亂流迴旋",
        power: 5.0,
        description: "降速 -50%，2 回合",
        effects: [{ kind: "slow", amount: 0.5, turns: 2 }],
      },
      { name: "萬呎高空", power: 9.5, description: "純傷害", effects: [] },
    ],
  },
  消防員: {
    attack: 3,
    defense: 4,
    specials: [
      {
        name: "高壓水龍",
        power: 3.0,
        description: "降攻 -10%，2 回合",
        effects: [{ kind: "weaken", amount: 0.1, turns: 2 }],
      },
      {
        name: "破窗救援",
        power: 5.0,
        description: "破防 -25%，2 回合",
        effects: [{ kind: "break", amount: 0.25, turns: 2 }],
      },
      {
        name: "烈火英雄",
        power: 8.0,
        description: "減傷 30%，2 回合",
        effects: [{ kind: "guard", amount: 0.3, turns: 2 }],
      },
    ],
  },
  業務: {
    attack: 1,
    defense: 2,
    specials: [
      {
        name: "簽約連擊",
        power: 3.5,
        description: "純傷害（兩段）",
        effects: [],
        hits: 2,
      },
      {
        name: "業績狂潮",
        power: 5.0,
        description: "增攻 +20%，2 回合",
        effects: [{ kind: "boost", amount: 0.2, turns: 2 }],
      },
      { name: "億萬大單", power: 9.5, description: "純傷害", effects: [] },
    ],
  },
  徵信偵探: {
    attack: 4,
    defense: 2,
    specials: [
      {
        name: "跟監突襲",
        power: 3.0,
        description: "破防 -15%，2 回合",
        effects: [{ kind: "break", amount: 0.15, turns: 2 }],
      },
      {
        name: "證據確鑿",
        power: 5.0,
        description: "降攻 -20%，2 回合",
        effects: [{ kind: "weaken", amount: 0.2, turns: 2 }],
      },
      {
        name: "真相大白",
        power: 8.0,
        description: "破防 -40%，3 回合",
        effects: [{ kind: "break", amount: 0.4, turns: 3 }],
      },
    ],
  },
  修護技工: {
    attack: 3,
    defense: 3,
    specials: [
      { name: "扳手重擊", power: 3.5, description: "純傷害", effects: [] },
      {
        name: "全面檢修",
        power: 4.5,
        description: "回血 25%，立即",
        effects: [{ kind: "heal", amount: 0.25 }],
      },
      {
        name: "引擎全開",
        power: 8.0,
        description: "增攻 +30%，3 回合",
        effects: [{ kind: "boost", amount: 0.3, turns: 3 }],
      },
    ],
  },
  美容師: {
    attack: 2,
    defense: 2,
    specials: [
      {
        name: "煥膚一擊",
        power: 2.5,
        description: "回血 15%，立即",
        effects: [{ kind: "heal", amount: 0.15 }],
      },
      {
        name: "完美護理",
        power: 5.0,
        description: "減傷 30%，2 回合",
        effects: [{ kind: "guard", amount: 0.3, turns: 2 }],
      },
      {
        name: "魅力全開",
        power: 8.0,
        description: "降攻 -30%，3 回合",
        effects: [{ kind: "weaken", amount: 0.3, turns: 3 }],
      },
    ],
  },
  攝影師: {
    attack: 3,
    defense: 2,
    specials: [
      {
        name: "閃光定格",
        power: 3.0,
        description: "降速 必定後手，1 回合；降攻 -15%，1 回合",
        effects: [
          { kind: "priority", turns: 1 },
          { kind: "weaken", amount: 0.15, turns: 1 },
        ],
      },
      {
        name: "連拍風暴",
        power: 6.0,
        description: "純傷害（三段）",
        effects: [],
        hits: 3,
      },
      {
        name: "決定性瞬間",
        power: 10.0,
        description: "純傷害（必定暴擊）",
        effects: [],
        fixedCritical: true,
      },
    ],
  },
  研究員: {
    attack: 2,
    defense: 2,
    specials: [
      {
        name: "實驗暴走",
        power: 3.0,
        description: "增攻 +10%，2 回合",
        effects: [{ kind: "boost", amount: 0.1, turns: 2 }],
      },
      {
        name: "連鎖反應",
        power: 5.0,
        description: "破防 -25%，2 回合",
        effects: [{ kind: "break", amount: 0.25, turns: 2 }],
      },
      { name: "終極方程式", power: 9.5, description: "純傷害", effects: [] },
    ],
  },
  工程師: {
    attack: 3,
    defense: 3,
    specials: [
      {
        name: "結構崩解",
        power: 3.0,
        description: "破防 -15%，2 回合",
        effects: [{ kind: "break", amount: 0.15, turns: 2 }],
      },
      { name: "鋼骨重擊", power: 6.0, description: "純傷害", effects: [] },
      {
        name: "萬丈高樓崩",
        power: 8.0,
        description: "破防 -40%，3 回合",
        effects: [{ kind: "break", amount: 0.4, turns: 3 }],
      },
    ],
  },
  社工: {
    attack: 2,
    defense: 3,
    specials: [
      {
        name: "溫柔守護",
        power: 3.0,
        description: "減傷 25%，2 回合",
        effects: [{ kind: "guard", amount: 0.25, turns: 2 }],
      },
      {
        name: "同心圓陣",
        power: 4.0,
        description: "減傷 30%，2 回合；回血 15%，立即",
        effects: [
          { kind: "guard", amount: 0.3, turns: 2 },
          { kind: "heal", amount: 0.15 },
        ],
      },
      {
        name: "大愛無疆",
        power: 6.5,
        description: "回血 35%，立即；降攻 -20%，3 回合",
        effects: [
          { kind: "heal", amount: 0.35 },
          { kind: "weaken", amount: 0.2, turns: 3 },
        ],
      },
    ],
  },
  老師: {
    attack: 2,
    defense: 3,
    specials: [
      {
        name: "粉筆連發",
        power: 3.5,
        description: "純傷害（兩段）",
        effects: [],
        hits: 2,
      },
      {
        name: "隨堂考",
        power: 5.0,
        description: "降速 -50%，2 回合",
        effects: [{ kind: "slow", amount: 0.5, turns: 2 }],
      },
      {
        name: "期末大考",
        power: 8.0,
        description: "降攻 -30%，3 回合",
        effects: [{ kind: "weaken", amount: 0.3, turns: 3 }],
      },
    ],
  },
  程式設計師: {
    attack: 3,
    defense: 2,
    specials: [
      {
        name: "無限迴圈",
        power: 3.0,
        description: "降速 -30%，2 回合",
        effects: [{ kind: "slow", amount: 0.3, turns: 2 }],
      },
      {
        name: "緩衝區溢位",
        power: 5.0,
        description: "破防 -25%，2 回合",
        effects: [{ kind: "break", amount: 0.25, turns: 2 }],
      },
      {
        name: "系統重構",
        power: 8.0,
        description: "增攻 +30%，3 回合",
        effects: [{ kind: "boost", amount: 0.3, turns: 3 }],
      },
    ],
  },
  會計: {
    attack: 2,
    defense: 2,
    specials: [
      {
        name: "精算一擊",
        power: 3.0,
        description: "破防 -15%，2 回合",
        effects: [{ kind: "break", amount: 0.15, turns: 2 }],
      },
      {
        name: "帳目核對",
        power: 5.0,
        description: "降攻 -20%，2 回合",
        effects: [{ kind: "weaken", amount: 0.2, turns: 2 }],
      },
      { name: "年終結算", power: 9.5, description: "純傷害", effects: [] },
    ],
  },
  偶像: {
    attack: 2,
    defense: 5,
    specials: [
      {
        name: "萬人應援",
        power: 2.5,
        description: "回血 15%，立即",
        effects: [{ kind: "heal", amount: 0.15 }],
      },
      {
        name: "舞台聚光",
        power: 5.0,
        description: "降攻 -20%，2 回合",
        effects: [{ kind: "weaken", amount: 0.2, turns: 2 }],
      },
      {
        name: "天王天后巨星光",
        power: 8.0,
        description: "降攻 -30%，3 回合；減傷 20%，3 回合",
        effects: [
          { kind: "weaken", amount: 0.3, turns: 3 },
          { kind: "guard", amount: 0.2, turns: 3 },
        ],
      },
    ],
  },
  房仲: {
    attack: 3,
    defense: 3,
    specials: [
      {
        name: "強迫成交",
        power: 3.0,
        description: "降速 -30%，2 回合",
        effects: [{ kind: "slow", amount: 0.3, turns: 2 }],
      },
      {
        name: "地段為王",
        power: 5.0,
        description: "增攻 +20%，2 回合",
        effects: [{ kind: "boost", amount: 0.2, turns: 2 }],
      },
      { name: "全城收購", power: 9.5, description: "純傷害", effects: [] },
    ],
  },
  職業運動員: {
    attack: 5,
    defense: 2,
    specials: [
      { name: "全壘打", power: 3.5, description: "純傷害", effects: [] },
      { name: "超級滿貫", power: 6.0, description: "純傷害", effects: [] },
      {
        name: "冠軍之魂",
        power: 8.0,
        description: "增攻 +30%，3 回合",
        effects: [{ kind: "boost", amount: 0.3, turns: 3 }],
      },
    ],
  },
  造型師: {
    attack: 3,
    defense: 3,
    specials: [
      {
        name: "華麗變身",
        power: 3.0,
        description: "增攻 +10%，2 回合",
        effects: [{ kind: "boost", amount: 0.1, turns: 2 }],
      },
      {
        name: "完美妝容",
        power: 5.0,
        description: "減傷 30%，2 回合",
        effects: [{ kind: "guard", amount: 0.3, turns: 2 }],
      },
      {
        name: "絕世風華",
        power: 8.0,
        description: "降攻 -30%，3 回合",
        effects: [{ kind: "weaken", amount: 0.3, turns: 3 }],
      },
    ],
  },
  特勤警察: {
    attack: 5,
    defense: 3,
    specials: [
      {
        name: "破門強攻",
        power: 3.0,
        description: "破防 -15%，2 回合",
        effects: [{ kind: "break", amount: 0.15, turns: 2 }],
      },
      {
        name: "戰術包圍",
        power: 5.0,
        description: "降速 -50%，2 回合",
        effects: [{ kind: "slow", amount: 0.5, turns: 2 }],
      },
      { name: "雷霆特攻", power: 9.5, description: "純傷害", effects: [] },
    ],
  },
  記者: {
    attack: 3,
    defense: 4,
    specials: [
      {
        name: "獨家爆料",
        power: 3.0,
        description: "破防 -15%，2 回合",
        effects: [{ kind: "break", amount: 0.15, turns: 2 }],
      },
      {
        name: "頭版頭條",
        power: 5.0,
        description: "降攻 -20%，2 回合",
        effects: [{ kind: "weaken", amount: 0.2, turns: 2 }],
      },
      {
        name: "號外風暴",
        power: 8.0,
        description: "破防 -40%，3 回合",
        effects: [{ kind: "break", amount: 0.4, turns: 3 }],
      },
    ],
  },
  醫師: {
    attack: 2,
    defense: 4,
    specials: [
      {
        name: "起死回生",
        power: 2.5,
        description: "回血 20%（HP 低於三成時改 40%），立即",
        effects: [{ kind: "heal", amount: 0.2, below: 0.3 }],
      },
      {
        name: "精準手術",
        power: 5.0,
        description: "破防 -25%，2 回合",
        effects: [{ kind: "break", amount: 0.25, turns: 2 }],
      },
      {
        name: "神之手",
        power: 6.5,
        description: "回血 30%，立即；保命 HP 1",
        effects: [{ kind: "heal", amount: 0.3 }, { kind: "survive" }],
      },
    ],
  },
  律師: {
    attack: 3,
    defense: 3,
    specials: [
      {
        name: "異議成立",
        power: 3.0,
        description: "反彈 25%，1 回合",
        effects: [{ kind: "reflect", amount: 0.25, turns: 1 }],
      },
      {
        name: "交叉詰問",
        power: 5.0,
        description: "降攻 -20%，2 回合",
        effects: [{ kind: "weaken", amount: 0.2, turns: 2 }],
      },
      {
        name: "終審判決",
        power: 8.0,
        description: "反彈 40%，2 回合",
        effects: [{ kind: "reflect", amount: 0.4, turns: 2 }],
      },
    ],
  },
  電競選手: {
    attack: 4,
    defense: 3,
    specials: [
      {
        name: "極限操作",
        power: 3.0,
        description: "降速 -30%，2 回合",
        effects: [{ kind: "slow", amount: 0.3, turns: 2 }],
      },
      {
        name: "五殺連斬",
        power: 6.0,
        description: "純傷害（五段）",
        effects: [],
        hits: 5,
      },
      {
        name: "世界冠軍領域",
        power: 7.5,
        description: "增攻 +30%，3 回合；降速 -50%，3 回合",
        effects: [
          { kind: "boost", amount: 0.3, turns: 3 },
          { kind: "slow", amount: 0.5, turns: 3 },
        ],
      },
    ],
  },
  創業家: {
    attack: 2,
    defense: 3,
    specials: [
      {
        name: "併購吞噬",
        power: 3.0,
        description: "吸取 傷害的 20%，立即",
        effects: [{ kind: "leech", amount: 0.2 }],
      },
      { name: "資本洪流", power: 6.0, description: "純傷害", effects: [] },
      {
        name: "帝國崛起",
        power: 7.5,
        description: "增攻 +30%，3 回合；破防 -25%，3 回合",
        effects: [
          { kind: "boost", amount: 0.3, turns: 3 },
          { kind: "break", amount: 0.25, turns: 3 },
        ],
      },
    ],
  },
  會計師: {
    attack: 2,
    defense: 3,
    specials: [
      {
        name: "查帳突襲",
        power: 3.0,
        description: "破防 -15%，2 回合",
        effects: [{ kind: "break", amount: 0.15, turns: 2 }],
      },
      {
        name: "財報攻防",
        power: 5.0,
        description: "減傷 30%，2 回合",
        effects: [{ kind: "guard", amount: 0.3, turns: 2 }],
      },
      {
        name: "審計風暴",
        power: 7.5,
        description: "降攻 -30%，3 回合；破防 -25%，3 回合",
        effects: [
          { kind: "weaken", amount: 0.3, turns: 3 },
          { kind: "break", amount: 0.25, turns: 3 },
        ],
      },
    ],
  },
  心理師: {
    attack: 2,
    defense: 4,
    specials: [
      {
        name: "催眠暗示",
        power: 3.0,
        description: "降攻 -10%，2 回合",
        effects: [{ kind: "weaken", amount: 0.1, turns: 2 }],
      },
      {
        name: "心靈防線",
        power: 5.0,
        description: "減傷 30%，2 回合",
        effects: [{ kind: "guard", amount: 0.3, turns: 2 }],
      },
      {
        name: "潛意識解放",
        power: 7.5,
        description: "降攻 -30%，3 回合；降速 -50%，2 回合",
        effects: [
          { kind: "weaken", amount: 0.3, turns: 3 },
          { kind: "slow", amount: 0.5, turns: 2 },
        ],
      },
    ],
  },
  時空行者: {
    attack: 4,
    defense: 4,
    specials: [
      {
        name: "時間遲滯",
        power: 3.0,
        description: "降速 必定後手，2 回合",
        effects: [{ kind: "priority", turns: 2 }],
      },
      {
        name: "時光倒流",
        power: 4.5,
        description: "回血 30%，立即",
        effects: [{ kind: "heal", amount: 0.3 }],
      },
      {
        name: "永恆迴廊",
        power: 7.5,
        description: "降速 必定後手，3 回合；增攻 +20%，3 回合",
        effects: [
          { kind: "priority", turns: 3 },
          { kind: "boost", amount: 0.2, turns: 3 },
        ],
      },
    ],
  },
  馭獸師: {
    attack: 4,
    defense: 4,
    specials: [
      {
        name: "萬獸齊鳴",
        power: 2.5,
        description: "靈獸追擊 1 次",
        effects: [{ kind: "assist", amount: 1 }],
      },
      {
        name: "靈獸合體",
        power: 4.5,
        description: "增攻 +20%，2 回合；靈獸追擊 1 次",
        effects: [
          { kind: "boost", amount: 0.2, turns: 2 },
          { kind: "assist", amount: 1 },
        ],
      },
      {
        name: "萬獸王降臨",
        power: 7.0,
        description: "靈獸追擊 2 次",
        effects: [{ kind: "assist", amount: 2 }],
      },
    ],
  },
  織影者: {
    attack: 5,
    defense: 3,
    specials: [
      {
        name: "影線一刺",
        power: 3.0,
        description: "破防 -15%，2 回合",
        effects: [{ kind: "break", amount: 0.15, turns: 2 }],
      },
      {
        name: "千絲縛影",
        power: 5.0,
        description: "降速 -50%，2 回合",
        effects: [{ kind: "slow", amount: 0.5, turns: 2 }],
      },
      { name: "影縫滅形", power: 9.5, description: "純傷害", effects: [] },
    ],
  },
  靈域守: {
    attack: 4,
    defense: 5,
    specials: [
      {
        name: "界域結界",
        power: 3.0,
        description: "減傷 20%，1 回合",
        effects: [{ kind: "guard", amount: 0.2, turns: 1 }],
      },
      {
        name: "鎮域反擊",
        power: 5.0,
        description: "反彈 30%，2 回合",
        effects: [{ kind: "reflect", amount: 0.3, turns: 2 }],
      },
      {
        name: "宗門鎮域",
        power: 7.0,
        description: "減傷 40%，3 回合；反彈 30%，3 回合",
        effects: [
          { kind: "guard", amount: 0.4, turns: 3 },
          { kind: "reflect", amount: 0.3, turns: 3 },
        ],
      },
    ],
  },
  靈甲戰士: {
    attack: 5,
    defense: 5,
    specials: [
      { name: "靈甲爆裂斬", power: 3.5, description: "純傷害", effects: [] },
      {
        name: "雙刃靈鎧",
        power: 4.5,
        description: "減傷 30%，2 回合；反彈 20%，2 回合",
        effects: [
          { kind: "guard", amount: 0.3, turns: 2 },
          { kind: "reflect", amount: 0.2, turns: 2 },
        ],
      },
      {
        name: "天罡靈甲陣",
        power: 7.5,
        description: "減傷 40%，3 回合；增攻 +20%，3 回合",
        effects: [
          { kind: "guard", amount: 0.4, turns: 3 },
          { kind: "boost", amount: 0.2, turns: 3 },
        ],
      },
    ],
  },
  靈醫: {
    attack: 3,
    defense: 5,
    specials: [
      {
        name: "聖光淨化",
        power: 2.5,
        description: "回血 20%，立即",
        effects: [{ kind: "heal", amount: 0.2 }],
      },
      {
        name: "靈魂復甦",
        power: 4.0,
        description: "保命 HP 1；回血 20%，立即",
        effects: [{ kind: "survive" }, { kind: "heal", amount: 0.2 }],
      },
      {
        name: "萬靈歸元",
        power: 6.0,
        description: "回血 50%，立即",
        effects: [{ kind: "heal", amount: 0.5 }],
      },
    ],
  },
  預知者: {
    attack: 4,
    defense: 4,
    specials: [
      {
        name: "命運改寫",
        power: 3.0,
        description: "閃避 1 次",
        effects: [{ kind: "dodge" }],
      },
      {
        name: "未來視界",
        power: 5.0,
        description: "降速 必定後手，2 回合",
        effects: [{ kind: "priority", turns: 2 }],
      },
      {
        name: "天命逆轉",
        power: 8.0,
        description: `純傷害（HP 低於一半時 +${3 * battleTuning.specialPowerScale} 倍）`,
        effects: [],
        lowHpPower: 11,
      },
    ],
  },
  鎮罪使: {
    attack: 5,
    defense: 4,
    specials: [
      {
        name: "罪業顯形",
        power: 3.0,
        description: "破防 -15%，2 回合",
        effects: [{ kind: "break", amount: 0.15, turns: 2 }],
      },
      { name: "斷罪一斬", power: 6.0, description: "純傷害", effects: [] },
      {
        name: "聖裁降臨",
        power: 8.0,
        description: "破防 -40%，3 回合",
        effects: [{ kind: "break", amount: 0.4, turns: 3 }],
      },
    ],
  },
  靈尊: {
    attack: 5,
    defense: 5,
    specials: [
      { name: "天地靈爆", power: 3.5, description: "純傷害", effects: [] },
      {
        name: "萬象歸一",
        power: 5.0,
        description: "增攻 +20%，2 回合；減傷 20%，2 回合",
        effects: [
          { kind: "boost", amount: 0.2, turns: 2 },
          { kind: "guard", amount: 0.2, turns: 2 },
        ],
      },
      {
        name: "至高靈尊・創世",
        power: 9.0,
        description: "回血 30%，立即",
        effects: [{ kind: "heal", amount: 0.3 }],
      },
    ],
  },
};
