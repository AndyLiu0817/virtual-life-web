import { mapCardArt } from "../src/map-card-art";
import { mapCardIds } from "../src/data/map-cards";
import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { cardArt, elementIcon } from "../src/battle-card-art";
import { basicAttackIds, cardIds } from "../src/data/battle-cards";

it("所有 35 張戰鬥卡、5 張一般攻擊與 5 個屬性圖示都有 WebP", () => {
  expect(cardIds).toHaveLength(35);
  for (const id of [...cardIds, ...basicAttackIds]) {
    expect(cardArt(id)).toContain(`/art/battle-cards/${id}.webp`);
    expect(
      existsSync(new URL(`../art/battle-cards/${id}.webp`, import.meta.url)),
    ).toBe(true);
  }
  for (const [element, file] of [
    ["火", "fire"],
    ["水", "water"],
    ["木", "wood"],
    ["土", "earth"],
    ["雷", "thunder"],
  ] as const) {
    expect(elementIcon(element)).toContain(`/art/battle/elements/${file}.webp`);
    expect(
      existsSync(
        new URL(`../art/battle/elements/${file}.webp`, import.meta.url),
      ),
    ).toBe(true);
  }
  expect(elementIcon("傳說")).toBe("");
});

it("24 張地圖卡的插圖", () => {
  expect(mapCardIds).toHaveLength(24);
  for (const id of mapCardIds) {
    expect(mapCardArt(id)).toContain(`/art/map-cards/${id}.webp`);
    expect(
      existsSync(new URL(`../art/map-cards/${id}.webp`, import.meta.url)),
    ).toBe(true);
  }
});
