import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import manifest from "../docs/battle-art/manifest.json";
import art from "../art/battle-anim/process_info.json";
import { actionFrames } from "../src/battle-animation";
import { spriteMarkup } from "../src/battle-art";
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
  const files = {
    shuoxin: ["shuoxin", "yanhu", "helun"],
    mingzhu: ["mingzhu", "chengmu", "hancheng"],
    qinglv: ["qinglv", "cuimai", "biluo"],
    nixin: ["nixin", "hongzhuo", "xiaoni"],
    boleng: ["boleng", "yinyi", "shuangyi"],
    dieyin: ["dieyin", "senlun", "xuanzhang"],
    shanleng: ["shanleng", "leihuan", "tingmian"],
    qingmang: ["qingmang", "dianluo", "tingluo"],
    zhiyuan: ["zhiyuan", "leijing", "yanmu"],
    yuanxin: ["yuanxin", "fangjing", "zhenque"],
    xishu: ["xishu"],
    lieleng: ["lieleng"],
    zhangmu: ["zhangmu"],
  } satisfies Record<keyof typeof beasts, string[]>;
  for (const [species, expected] of Object.entries(files)) {
    const beast = beasts[species as keyof typeof beasts];
    beast.names.forEach((name, rank) => {
      expect(names.get(name), name).toMatchObject({
        element: beast.element,
        stage: rank + 1,
        heightScale:
          (
            { xishu: 1.25, lieleng: 1.15, zhangmu: 1.1 } as Record<
              string,
              number
            >
          )[species] ?? [1, 1.1, 1.25][rank],
        file: expect.stringMatching(new RegExp(`_${expected[rank]}\\.png$`)),
      });
    });
  }
});

test("33 隻靈獸都有三姿，動作沿用定稿翻轉規則", () => {
  const sprites = manifest.beasts;
  expect(sprites).toHaveLength(33);
  const entries = Object.entries(art).filter(
    ([, info]) => typeof info === "object" && "manifest_id" in info,
  );
  expect(entries).toHaveLength(sprites.length);
  for (const sprite of sprites) {
    const entry = entries.find(
      ([, info]) =>
        typeof info === "object" &&
        "manifest_id" in info &&
        info.manifest_id === sprite.id &&
        info.stage === sprite.stage &&
        info.name === sprite.name,
    );
    expect(entry, sprite.name).toBeDefined();
    const [id, info] = entry!;
    if (typeof info !== "object") throw new Error(sprite.name);
    const frames = actionFrames(sprite.name);
    expect(frames.match(/data-frame="/g), sprite.name).toHaveLength(3);
    for (const pose of ["charge", "attack", "hit"]) {
      const file = `${id}_${pose}.webp`;
      const bytes = readFileSync(
        new URL(`../art/battle-anim/${file}`, import.meta.url),
      );
      expect(bytes.toString("ascii", 8, 12), file).toBe("WEBP");
      expect(frames).toMatch(
        new RegExp(`data-frame="${pose}" src="[^"]*${file}`),
      );
    }
    for (const side of ["ally", "opponent"] as const) {
      const markup = spriteMarkup(sprite, side, frames);
      expect(markup, sprite.name).toContain(frames);
      expect(
        markup.includes("battle-sprite-flipped"),
        `${sprite.name} ${side}`,
      ).toBe(info.facing === (side === "ally" ? "right" : "left"));
    }
  }
  expect(actionFrames("未收錄")).toBe("");
});
