import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import manifest from "../docs/battle-art/manifest.json";
import { beasts } from "../src/data/beasts";

test("定稿戰鬥素材符合 manifest 的 MD5", () => {
  for (const { file, md5 } of [
    ...manifest.arenas,
    ...manifest.styleReferences,
    ...manifest.beasts,
  ]) {
    const bytes = readFileSync(new URL(`../${file}`, import.meta.url));
    expect(createHash("md5").update(bytes).digest("hex"), file).toBe(md5);
  }
});

test("遊戲中的進化名與定稿素材對應", () => {
  const names = new Map(manifest.beasts.map((sprite) => [sprite.name, sprite]));
  for (const beast of Object.values(beasts)) {
    beast.names.forEach((name, rank) => {
      expect(names.get(name), name).toMatchObject({
        element: beast.element,
        stage: rank + 1,
        heightScale: [1, 1.1, 1.25][rank],
      });
    });
  }
});
