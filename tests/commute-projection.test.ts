import { expect, test } from "vitest";
import { commuteProjection } from "../src/chenxi-tiles/commute-projection";
import { commuteObstacleArt } from "../src/chenxi-tiles/commute-scene";
import { commuteRush as rules } from "../src/data/chenxi-story";
import { createRun, step } from "../src/game/chenxi-commute";

test.each([
  {
    orientation: "portrait" as const,
    width: 360,
    height: 675,
    cover: 675 / 1280,
    artHeight: 1280,
    vp: 408.1,
    foot: 740,
  },
  {
    orientation: "landscape" as const,
    width: 1120,
    height: 702,
    cover: 702 / 720,
    artHeight: 720,
    vp: 379.6,
    foot: 640,
  },
])(
  "校驗 $orientation 路面的深度、縮放與裁切",
  ({ orientation, width, height, cover, artHeight, vp, foot }) => {
    const scene = commuteProjection(orientation, width, height);
    const cropY = (height - artHeight * cover) / 2;
    for (const [position, scale] of [
      [0, 1 / 8],
      [rules.playerPosition, 1],
      [1, (1 + 7 / rules.playerPosition) / 8],
    ]) {
      const [left, center, right] = [0, 1, 2].map((lane) =>
        scene.point(lane, position),
      );
      expect(center.y).toBeCloseTo((vp + (foot - vp) * scale) * cover + cropY);
      expect(center.scale).toBeCloseTo(scale);
      expect(left.x).toBeLessThan(center.x);
      expect(right.x).toBeGreaterThan(center.x);
      expect(left.x).toBeGreaterThan(0);
      expect(right.x).toBeLessThan(width);
    }
  },
);

test("障礙圖依出現時間與線道固定選擇，保留固定種子的障礙序列", () => {
  function simulate(renderArt: boolean) {
    let run = createRun(0);
    const sequence = [];
    const art = [];
    while (run.elapsed < rules.durationMs) {
      const lastSpawn = run.nextSpawn;
      run = step(run, rules.tickMs);
      if (lastSpawn === run.nextSpawn) continue;
      const { lane, type } = run.obstacles.at(-1)!;
      sequence.push([run.elapsed, run.seed, lane, type]);
      if (renderArt)
        art.push(commuteObstacleArt(type, lane, run.elapsed / rules.tickMs));
    }
    return { sequence, art };
  }
  const withArt = simulate(true);
  expect(withArt.sequence).toEqual(simulate(false).sequence);
  expect(withArt.art).toEqual(simulate(true).art);
  expect(new Set(withArt.art).size).toBe(6);
});
