import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import { preloadSchool } from "../src/board-view";
import {
  shadowExpression,
  shadowPortrait,
  type ShadowExpression,
} from "../src/chenxi-tiles/shadow-art";
import { chenxiBoard } from "../src/data/chenxi-board";

function dimensions(path: string) {
  const webp = readFileSync(new URL(`../src/${path}`, import.meta.url));
  expect(webp.toString("ascii", 8, 16)).toBe("WEBPVP8X");
  expect(webp[20] & 0x10).toBe(0x10);
  return [webp.readUIntLE(24, 3) + 1, webp.readUIntLE(27, 3) + 1];
}

test("晨曦市預載全部 20 張影棋子 WebP，各姿勢維持原尺寸", async () => {
  const loaded: string[] = [];
  vi.stubGlobal(
    "Image",
    class {
      src = "";
      async decode() {
        loaded.push(this.src);
      }
    },
  );
  try {
    await preloadSchool(chenxiBoard, "boy", vi.fn());
  } finally {
    vi.unstubAllGlobals();
  }
  const stills = ["stand", "win", "awake-stand", "awake-win"].map(
    (pose) => `shadow-${pose}.webp`,
  );
  const frames = ["front", "back"].flatMap((direction) =>
    Array.from(
      { length: 8 },
      (_, i) => `walk/shadow-${direction}-${i + 1}.webp`,
    ),
  );
  const folder = "board-art/chenxi/shadow";
  expect(loaded.filter((url) => url.includes(`/${folder}/`)).sort()).toEqual(
    [...stills, ...frames].map((file) => `/src/${folder}/${file}`).sort(),
  );
  for (const file of stills)
    expect(dimensions(`${folder}/${file}`)).toEqual([116, 197]);
  for (const file of frames)
    expect(dimensions(`${folder}/${file}`)).toEqual([104, 192]);
});

test("六張全身立繪有可用網址及正確尺寸，缺檔回傳 undefined", () => {
  const expressions = [
    "calm",
    "mock",
    "shaken",
    "annoyed",
    "awake1",
    "awake2",
  ] as const;
  for (const expression of expressions) {
    const path = `chenxi-tiles/shadow-art/shadow-${expression}.webp`;
    expect(shadowPortrait(expression)).toBe(`/src/${path}`);
    expect(dimensions(path)).toEqual([720, 1280]);
  }
  expect(shadowPortrait("missing" as ShadowExpression)).toBeUndefined();
});

test("表情與覺醒狀態衝突時使用該狀態的預設", () => {
  expect(shadowExpression()).toBe("calm");
  expect(shadowExpression(true)).toBe("awake1");
  expect(shadowExpression(false, "mock")).toBe("mock");
  expect(shadowExpression(true, "awake2")).toBe("awake2");
  expect(shadowExpression(false, "awake2")).toBe("calm");
  expect(shadowExpression(true, "mock")).toBe("awake1");
});
