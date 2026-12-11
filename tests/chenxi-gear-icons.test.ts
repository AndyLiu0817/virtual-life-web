import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  gearIcon,
  gearIconUrl,
  itemIcon,
  itemIconUrl,
} from "../src/chenxi-tiles/gear-icon";
import { npcPortrait, shopClerkPortrait } from "../src/chenxi-tiles/npc-art";
import { beastGear, heroGear } from "../src/data/chenxi-economy";
import {
  beastGearKey,
  type BeastGear,
  type GearLevel,
} from "../src/game/chenxi-gear";

import { transparentWebpSize } from "./fixtures/webp";

const gear = Object.entries({ ...heroGear, ...beastGear }).flatMap(
  ([type, spec]) => spec.levels.map((_, index) => [type, index + 1] as const),
);
const items = [
  "lunchbox",
  "beefnoodle",
  "energyDrink",
  "beastSnack",
  "beastFeast",
];

function expectWebp(
  path: string,
  height: number,
  codec: "VP8X" | "VP8L" = "VP8X",
) {
  const webp = readFileSync(
    new URL(`../src/chenxi-tiles/${path}`, import.meta.url),
  );
  expect(transparentWebpSize(webp, codec)).toEqual([256, height]);
}

test.each(gear)("有對應圖示：%s Lv%s", (type, level) => {
  expect(gearIconUrl(type, level)).toBeTruthy();
  if (Object.hasOwn(beastGear, type)) {
    const key = beastGearKey(type as BeastGear, level as GearLevel);
    expect(key).toBe(`${type}-${level}`);
    expect(gearIconUrl(type, level)).toMatch(new RegExp(`/${key}\\.webp$`));
  }
});

test("圖示目錄只包含裝備與五個回復道具圖示", () => {
  const files = readdirSync(
    new URL("../src/chenxi-tiles/gear-icons/", import.meta.url),
  );
  expect(files.filter((name) => name.endsWith(".webp")).sort()).toEqual(
    [
      ...gear.map(([type, level]) => `${type}-${level}.webp`),
      ...items.map((id) => `${id}.webp`),
    ].sort(),
  );
});

test.each(items)("對應透明道具圖示：%s", (id) => {
  const path = `gear-icons/${id}.webp`;
  const url = `/src/chenxi-tiles/${path}`;
  expect(itemIconUrl(id)).toBe(url);
  expect(itemIcon(id)).toBe(
    `<img class="chenxi-gear-icon" src="${url}" alt="" width="48" height="48" decoding="async">`,
  );
  expectWebp(path, 256);
});

test("沒有對應圖示的道具退回純文字", () => {
  expect(itemIconUrl("missing")).toBeUndefined();
  expect(itemIcon("missing")).toBe("");
});

test.each([
  ["蔡伯", "caibo"],
  ["老林", "laolin"],
  ["阿源伯", "ayuan"],
])("對應透明 NPC 立繪：%s", (who, id) => {
  const path = `npc-art/${id}.webp`;
  expect(npcPortrait(who)).toBe(`/src/chenxi-tiles/${path}`);
  expectWebp(path, 492, id === "ayuan" ? "VP8L" : "VP8X");
});

test("道具店店員立繪有網址並維持原尺寸和透明度", () => {
  expect(shopClerkPortrait()).toBe("/src/chenxi-tiles/npc-art/shop-clerk.webp");
  expectWebp("npc-art/shop-clerk.webp", 492);
});

test.each(["影", "旁白", undefined])("沒有 NPC 立繪：%s", (who) => {
  expect(npcPortrait(who)).toBeUndefined();
});

test.each([
  ["sword", 1],
  ["weapon", 4],
] as const)("缺檔時退回純文字：%s Lv%s", (type, level) => {
  expect(gearIconUrl(type, level)).toBeUndefined();
  expect(gearIcon(type, level)).toBe("");
});
