import type { BoardStage } from "./data/school-board";

export function boardMusic<Stage extends BoardStage | "chenxi">(
  stage: Stage,
): `board_${Stage}` {
  return `board_${stage}`;
}
