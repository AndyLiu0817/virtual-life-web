import type { BeastId, Element } from "./beasts";
import { bossTuning } from "./boss-tuning";

type Condition = Element | "first" | "faster" | "low";
type Effect =
  | "boost"
  | "power"
  | "guard"
  | "endHeal"
  | "speed"
  | "defense"
  | "slow"
  | "heal"
  | "elementGuard";
export type SkillEffectRule = readonly [
  Effect,
  number,
  condition?: Condition,
  duration?: "round" | "battle",
];
const { small, defense, mingzhuGuard, mingzhuHeal, dieyinHeal, xishuGuard } =
  bossTuning.skillEffects;

export const beastSkillEffectRules: Partial<
  Record<BeastId, readonly SkillEffectRule[]>
> = {
  shuoxin: [
    ["boost", small, undefined, "battle"],
    ["power", small, "木"],
  ],
  mingzhu: [
    ["guard", mingzhuGuard],
    ["endHeal", mingzhuHeal],
  ],
  qinglv: [
    ["speed", small, undefined, "battle"],
    ["power", small, "faster"],
  ],
  nixin: [
    ["power", small, "first"],
    ["defense", -defense],
  ],
  boleng: [
    ["slow", small, undefined, "battle"],
    ["speed", small, "火"],
  ],
  dieyin: [
    ["heal", dieyinHeal],
    ["power", small, "low"],
  ],
  shanleng: [
    ["slow", small, undefined, "battle"],
    ["speed", small, "水"],
  ],
  qingmang: [
    ["speed", small, undefined, "battle"],
    ["slow", small, undefined, "battle"],
  ],
  zhiyuan: [
    ["defense", defense],
    ["elementGuard", defense],
  ],
  yuanxin: [
    ["slow", small, undefined, "battle"],
    ["defense", defense, "雷"],
  ],
  xishu: [["guard", xishuGuard]],
};

export function skillEffectApplies(
  condition: SkillEffectRule[2],
  enemy: Element,
  timing: { first: boolean; faster: boolean; low: boolean },
) {
  if (!condition) return true;
  if (condition === "first" || condition === "faster" || condition === "low")
    return timing[condition];
  return condition === enemy;
}
