import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { fatherClueCg, storyCgVariants } from "../src/chenxi-tiles/clue-art";
import { scriptVars } from "../src/game/chenxi-story";
import { createSave } from "../src/game/saves";
import { jpegSize } from "./fixtures/jpeg";
import { transparentWebpSize } from "./fixtures/webp";

const manifest = `
73bece4d78fd4f804fe2fd577aa1028a  art/story/cg_father_clue1_female_portrait.jpg
9b7e992368222b9df880a231cc8d556e  art/story/cg_father_clue1_male_portrait.jpg
205f187309fb60a769fb7151bcedcd16  art/story/cg_father_clue2_female_portrait.jpg
ce1fc025238845da105d6f5329d661f9  art/story/cg_father_clue2_male_portrait.jpg
8769697339b43be28a1e1799ac8a00c3  art/story/cg_father_clue3_female_portrait.jpg
cf549c42c50f82399a7a682a9a61dc4f  art/story/cg_father_clue3_male_portrait.jpg
613a0f5b8ec592e541c66406a27b115b  art/story/cg_father_clue1_female_1280.jpg
0b9ddbf921543302b45540bffc2da947  art/story/cg_father_clue1_male_1280.jpg
eaab57d7117639dc5a09f729c76742a0  art/story/cg_father_clue2_female_1280.jpg
fc8a22312a9cc84121fd56838536d296  art/story/cg_father_clue2_male_1280.jpg
01ac8a9e475170a947f06088e7982805  art/story/cg_father_clue3_female_1280.jpg
1b085bedb3345d775705eda5859c916b  art/story/cg_father_clue3_male_1280.jpg
6bf7f3765d8ffaaba49f0292f6593593  art/story/cg_dream1_female_1280.jpg
e776b7407465ef5caf14e32d286c2d15  art/story/cg_dream1_female_portrait.jpg
37f23ac2770d6d638b41a6220a0f7677  art/story/cg_dream1_male_1280.jpg
5ccae26a6f4f379312a38cbf0ee3d27f  art/story/cg_dream1_male_portrait.jpg
904d4f722c8a25417fe47fe540e02f83  art/story/cg_dream2_female_1280.jpg
07764a22c2e4ccc02a71b8271d2fde11  art/story/cg_dream2_female_portrait.jpg
dbd3182922bb357283651bcd639d9d40  art/story/cg_dream2_male_1280.jpg
5811abee046719c6374a6a771827eb07  art/story/cg_dream2_male_portrait.jpg
74daaeb3c285dd6f4d6700e4977d4a4b  art/story/cg_dream3_female_1280.jpg
80bb71d4827e75c63972a58936c7b99d  art/story/cg_dream3_female_portrait.jpg
7a0cd097d89ec6dc3983f0c5d8c43076  art/story/cg_dream3_male_1280.jpg
8ab2cecc68334f6dd133788b0b0804b9  art/story/cg_dream3_male_portrait.jpg
d9fc6421a0cfadb1d32a31ca25155ac0  src/chenxi-tiles/npc-art/ayuan.webp
`.trim();

test("核可素材的 MD5、影像格式、尺寸與透明度符合規格", () => {
  expect(manifest.split("\n")).toHaveLength(25);
  for (const row of manifest.split("\n")) {
    const [md5, file] = row.split("  ");
    const bytes = readFileSync(new URL(`../${file}`, import.meta.url));
    expect(createHash("md5").update(bytes).digest("hex"), file).toBe(md5);
    if (file.endsWith(".webp"))
      expect(transparentWebpSize(bytes, "VP8X"), file).toEqual([720, 1280]);
    else
      expect(jpegSize(bytes), file).toEqual(
        file.endsWith("_portrait.jpg") ? [720, 1280] : [1280, 720],
      );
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

test("夢境與線索依性別提供橫式與直式 CG", () => {
  for (const gender of ["male", "female"] as const) {
    for (const id of ["dream1", "dream2", "dream3"]) {
      const cg = storyCgVariants(id, gender);
      expect(cg?.landscape).toContain(`cg_${id}_${gender}_1280.jpg`);
      expect(cg?.portrait).toContain(`cg_${id}_${gender}_portrait.jpg`);
    }
    for (const id of ["clue1", "clue2", "clue3"]) {
      const cg = storyCgVariants(id, gender);
      expect(cg?.landscape).toBe(fatherClueCg(id, gender));
      expect(cg?.portrait).toContain(`cg_father_${id}_${gender}_portrait.jpg`);
    }
    expect(storyCgVariants("unknown", gender)).toBeUndefined();
  }
});
