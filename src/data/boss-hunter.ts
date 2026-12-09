import { specialBeasts } from "./special-beasts";

const { lieleng, zhangmu } = specialBeasts;
export const enemyOrder = ["lieleng", "zhangmu", "body"] as const;
export type HunterUnit = (typeof enemyOrder)[number];

export const hunter = {
  lieleng: { ...lieleng, name: lieleng.names[0], skillEvery: 2 },
  zhangmu: { ...zhangmu, name: zhangmu.names[0], skillEvery: 2 },
  body: {
    name: "追獵者・巨獸形",
    element: "土",
    hp: lieleng.hp + zhangmu.hp,
    attack: 22,
    defense: 16,
    speed: 11,
    basic: { name: "獸爪", powers: [1.4] },
    skill: { name: "崩地", powers: [2] },
    skillEvery: 3,
  },
} as const;
