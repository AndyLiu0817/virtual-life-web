import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { fatherClueCg } from "../src/chenxi-tiles/clue-art";
import { scriptVars } from "../src/game/chenxi-story";
import { createSave } from "../src/game/saves";
import { transparentWebpSize } from "./fixtures/webp";

const manifest = `
613a0f5b8ec592e541c66406a27b115b  art/story/cg_father_clue1_female_1280.jpg
0b9ddbf921543302b45540bffc2da947  art/story/cg_father_clue1_male_1280.jpg
eaab57d7117639dc5a09f729c76742a0  art/story/cg_father_clue2_female_1280.jpg
fc8a22312a9cc84121fd56838536d296  art/story/cg_father_clue2_male_1280.jpg
01ac8a9e475170a947f06088e7982805  art/story/cg_father_clue3_female_1280.jpg
1b085bedb3345d775705eda5859c916b  art/story/cg_father_clue3_male_1280.jpg
04a3e0f366913e2218d3bcf40519f46e  src/chenxi-tiles/npc-art/ayuan.webp
`.trim();

function jpegSize(bytes: Buffer) {
  expect(bytes.readUInt16BE(0)).toBe(0xffd8);
  for (let offset = 2; offset + 8 < bytes.length;) {
    const marker = bytes.readUInt16BE(offset);
    if (marker === 0xffc0 || marker === 0xffc2)
      return [bytes.readUInt16BE(offset + 7), bytes.readUInt16BE(offset + 5)];
    offset += 2 + bytes.readUInt16BE(offset + 2);
  }
  throw new Error("JPEG 檔案缺少影像尺寸");
}

test("核可素材的 MD5、影像格式、尺寸與透明度符合規格", () => {
  expect(manifest.split("\n")).toHaveLength(7);
  for (const row of manifest.split("\n")) {
    const [md5, file] = row.split("  ");
    const bytes = readFileSync(new URL(`../${file}`, import.meta.url));
    expect(createHash("md5").update(bytes).digest("hex"), file).toBe(md5);
    if (file.endsWith(".webp"))
      expect(transparentWebpSize(bytes, "VP8L"), file).toEqual([256, 492]);
    else expect(jpegSize(bytes), file).toEqual([1280, 720]);
  }
});

test("只有三個線索場次依性別對應 CG", () => {
  for (const gender of ["male", "female"] as const) {
    for (const id of ["clue1", "clue2", "clue3"])
      expect(fatherClueCg(id, gender)).toContain(
        `cg_father_${id}_${gender}_1280.jpg`,
      );
    for (const id of ["visit", "duel-clue", "dream1", "wedding", "unknown"])
      expect(fatherClueCg(id, gender)).toBeUndefined();
  }
});

test.each([
  ["boy", "male"],
  ["girl", "female"],
] as const)("scriptVars 對 %s 存檔提供 %s 分支", (gender, branch) => {
  const save = createSave({
    name: "小晴",
    gender,
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  });
  const genderBranches = scriptVars(save).branches?.filter(
    (entry) => entry === "male" || entry === "female",
  );
  expect(genderBranches).toEqual([branch]);
});
