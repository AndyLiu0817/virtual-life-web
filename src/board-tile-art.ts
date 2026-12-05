import type { TileKind } from "./data/junior";
import type { BoardPresentation } from "./data/school-board";
import type { Save } from "./game/saves";

export function districtArtOwner(property?: { owner: string }) {
  if (!property) return "none";
  return property.owner === "player" ? "mine" : "rival";
}

export function tileArtName(
  stage: BoardPresentation["stage"],
  kind: TileKind,
  property?: Save["chenxi"]["districts"][string],
) {
  if (stage !== "chenxi") return `${kind}-clay`;
  const district = kind === "district" && property;
  const variant = district
    ? `-${districtArtOwner(district)}-lv${district.level}`
    : "";
  return `chenxi/chenxi-${kind}${variant}-clay`;
}
