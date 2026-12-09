import { commuteRush as rules } from "../data/chenxi-story";
import geometry from "./commute-art/bg/commute_geometry.json";

export type Orientation = keyof typeof geometry;

export function commuteProjection(
  orientation: Orientation,
  width: number,
  height: number,
) {
  const {
    size: [artWidth, artHeight],
    vanishing_point: [, vanishingY],
    player_foot_y: footY,
    road_left_edge: {
      "x=a*y+b": [leftSlope, leftIntercept],
    },
    road_right_edge: {
      "x=a*y+b": [rightSlope, rightIntercept],
    },
    suggested_height_at_foot_y_px: artPlayerHeight,
  } = geometry[orientation];
  const cover = Math.max(width / artWidth, height / artHeight);
  const offsetX = (width - artWidth * cover) / 2;
  const offsetY = (height - artHeight * cover) / 2;
  const zFar = 8;

  return {
    width,
    height,
    playerHeight: artPlayerHeight * cover,
    point(lane: number, position: number) {
      const scale = (1 + (position * (zFar - 1)) / rules.playerPosition) / zFar;
      const artY = vanishingY + (footY - vanishingY) * scale;
      const left = leftSlope * artY + leftIntercept;
      const right = rightSlope * artY + rightIntercept;
      const artX = left + ((right - left) * (lane + 0.5)) / rules.lanes;
      return { x: artX * cover + offsetX, y: artY * cover + offsetY, scale };
    },
  };
}
