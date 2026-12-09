import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import manifest from "../docs/shadow-mohuan-punch/asset_manifest.json";
import { actionFrames } from "../src/battle-animation";
import { beastSprite, spriteMarkup } from "../src/battle-art";
import { shadowActionFrames, shadowBeastSprite } from "../src/shadow-beast-art";

test("核可的墨環與打卡衝刺素材符合 manifest 的 MD5", () => {
  for (const { file, md5 } of manifest.files) {
    const bytes = readFileSync(new URL(`../${file}`, import.meta.url));
    expect(createHash("md5").update(bytes).digest("hex"), file).toBe(md5);
  }
});

test.each([
  ["閃稜", "shanleng"],
  ["雷環", "leihuan"],
  ["霆冕", "tingmian"],
])("影的%s沿用原版立繪與三段動作圖的定位", (name, id) => {
  const sprite = beastSprite(name)!;
  const normalFrames = actionFrames(name);
  const shadowFrames = shadowActionFrames(name);
  const shadowSource = shadowBeastSprite(name)!;
  expect(shadowSource).toMatch(new RegExp(`_${id}_mohuan\\.png$`));
  for (const pose of ["charge", "attack", "hit"]) {
    expect(shadowFrames).toMatch(
      new RegExp(
        `data-frame="${pose}" src="[^"]*_${id}_mohuan_${pose}\\.webp"`,
      ),
    );
  }
  const stripSources = (markup: string) =>
    markup.replaceAll(/src="[^"]*"/g, "");
  expect(stripSources(shadowFrames)).toBe(stripSources(normalFrames));
  const opponent = spriteMarkup(sprite, "opponent", normalFrames);
  const mohuan = spriteMarkup(sprite, "opponent", shadowFrames, shadowSource);
  expect(mohuan).toContain(`src="${shadowSource}" alt="${name}"`);
  expect(stripSources(mohuan)).toBe(stripSources(opponent));
  expect(opponent).not.toContain("_mohuan");
  expect(spriteMarkup(sprite, "ally", normalFrames)).not.toContain("_mohuan");
});
