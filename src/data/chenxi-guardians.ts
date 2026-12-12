import type { BeastId } from "./beasts";
import type { districts } from "./chenxi-board";

export const districtGuardians = {
  晨光西町: ["qinglv", "dieyin"],
  書香街: ["zhiyuan", "yuanxin"],
  老港埕: ["mingzhu", "boleng"],
  星光夜市: ["shuoxin", "nixin"],
  天星商圈: ["shanleng", "qingmang"],
} as const satisfies Record<
  (typeof districts)[number]["name"],
  readonly [BeastId, BeastId]
>;
