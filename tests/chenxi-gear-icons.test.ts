import { readdirSync } from "node:fs";
import { expect, test } from "vitest";
import { gearIcon, gearIconUrl } from "../src/chenxi-tiles/gear-icon";
import { beastGear, heroGear } from "../src/data/chenxi-economy";
import {
  beastGearKey,
  type BeastGear,
  type GearLevel,
} from "../src/game/chenxi-gear";

const gear = Object.entries({ ...heroGear, ...beastGear }).flatMap(
  ([type, spec]) => spec.levels.map((_, index) => [type, index + 1] as const),
);

test.each(gear)("有對應圖示：%s Lv%s", (type, level) => {
  expect(gearIconUrl(type, level)).toBeTruthy();
  if (Object.hasOwn(beastGear, type)) {
    const key = beastGearKey(type as BeastGear, level as GearLevel);
    expect(key).toBe(`${type}-${level}`);
    expect(gearIconUrl(type, level)).toMatch(new RegExp(`/${key}\\.webp$`));
  }
});

test("圖示目錄與裝備資料一一對應", () => {
  const files = readdirSync(
    new URL("../src/chenxi-tiles/gear-icons/", import.meta.url),
  );
  expect(files.filter((name) => name.endsWith(".webp")).sort()).toEqual(
    gear.map(([type, level]) => `${type}-${level}.webp`).sort(),
  );
});

test.each([
  ["sword", 1],
  ["weapon", 4],
] as const)("缺檔時退回純文字：%s Lv%s", (type, level) => {
  expect(gearIconUrl(type, level)).toBeUndefined();
  expect(gearIcon(type, level)).toBe("");
});
