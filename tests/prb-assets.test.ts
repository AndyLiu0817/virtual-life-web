import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { mapCards, mapCardIds } from "../src/data/map-cards";
import { mapCardArt } from "../src/map-card-art";

test.each([
  ["frozen_back", 51520, "8e5aa868607b62feb99bc7a1746c2cac"],
  ["frozen_front", 18996, "b8b8d6baa4275de5bd46e59d1b4925ca"],
] as const)("%s 鎖定冰殼素材", (name, size, hash) => {
  const bytes = readFileSync(
    new URL(`../art/map-cards/fx/${name}.webp`, import.meta.url),
  );
  expect(bytes.toString("ascii", 8, 16)).toBe("WEBPVP8X");
  expect(bytes.readUIntLE(24, 3) + 1).toBe(512);
  expect(bytes.readUIntLE(27, 3) + 1).toBe(512);
  expect(bytes.length).toBe(size);
  expect(createHash("md5").update(bytes).digest("hex")).toBe(hash);
});

test("16 張陷害與防禦卡有原始卡面", () => {
  const ids = mapCardIds.filter((id) => mapCards[id].category !== "移動");
  expect(ids).toHaveLength(16);
  for (const id of ids) expect(mapCardArt(id)).toBeTruthy();
});
