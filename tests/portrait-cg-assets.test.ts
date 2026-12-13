import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import { weddingCg } from "../src/love-view";
import { graduationCg } from "../src/story-view";
import { jpegSize } from "./fixtures/jpeg";

vi.mock("../src/audio", () => ({}));

const manifest = `
5d80a4c398c16f40a47152c0592c86f5  art/cg_birth_portrait.jpg
2c511a4da198158c3289841136f0bc1d  art/cg_confession_bg_portrait.jpg
c1b54e756f57f93e3d3df860f87a8bdb  art/cg_exam_result_portrait.jpg
5d2ebfa39d6fdcd19b8007c5d964d2a1  art/cg_first_job_portrait.jpg
e4758a335ef39569edbdebd9ea8637b1  art/cg_wedding_bai_xingyu_portrait.jpg
bc34d1e569a23e201c3722185264a17b  art/cg_wedding_chen_boyu_portrait.jpg
51da77b5ae3c3795f0d6489bd3dee372  art/cg_wedding_lin_xiaoqing_portrait.jpg
ab292f69d8b17a5318a67ab8c17e57eb  art/cg_wedding_ling_haochen_portrait.jpg
df5207e028fc62ddcca959df9093d0a2  art/cg_wedding_shen_shuheng_portrait.jpg
712c366b1a9dede73885d0e159c63497  art/cg_wedding_su_yining_portrait.jpg
3aadd22bfabada70479598a1fc4af359  art/cg_wedding_wu_chengen_portrait.jpg
8058d2f32bcbbd23b700f276e0fc0892  art/cg_wedding_xu_zhiyan_portrait.jpg
3a401d2480002c795b66a6c17fb90fb0  art/story/cg_boss_entrance_female_portrait.jpg
d236644a8d48d5e96bd25fdabab525ec  art/story/cg_boss_entrance_male_portrait.jpg
13573b0ba72088a4f0d3e880ae0892af  art/story/cg_boss_transform_female_portrait.jpg
cf5ed2eb4596a67ada2f9353a304ab2c  art/story/cg_boss_transform_male_portrait.jpg
a7c2b3ae45b244cd23aacc9bceac7e19  art/story/cg_chenxi_failure_female_portrait.jpg
6bb23d52539b645098061547edfabf46  art/story/cg_chenxi_failure_male_portrait.jpg
73bece4d78fd4f804fe2fd577aa1028a  art/story/cg_father_clue1_female_portrait.jpg
9b7e992368222b9df880a231cc8d556e  art/story/cg_father_clue1_male_portrait.jpg
205f187309fb60a769fb7151bcedcd16  art/story/cg_father_clue2_female_portrait.jpg
ce1fc025238845da105d6f5329d661f9  art/story/cg_father_clue2_male_portrait.jpg
8769697339b43be28a1e1799ac8a00c3  art/story/cg_father_clue3_female_portrait.jpg
cf549c42c50f82399a7a682a9a61dc4f  art/story/cg_father_clue3_male_portrait.jpg
5e799726a67c9202e67cd35c7038bbc1  art/story/cg_graduation_female_portrait.jpg
d6e2fbda8a7b11702aa0ad6f86710802  art/story/cg_graduation_male_portrait.jpg
7bd4028482acb60540285addeeb3dc30  art/story/cg_world_map_portrait.jpg
`
  .trim()
  .split("\n");

test("27 張直向 CG 的 MD5、JPEG 尺寸與橫向配對", () => {
  expect(manifest).toHaveLength(27);
  for (const row of manifest) {
    const [md5, path] = row.split("  ");
    const portrait = readFileSync(new URL(`../${path}`, import.meta.url));
    expect(createHash("md5").update(portrait).digest("hex"), path).toBe(md5);
    expect(jpegSize(portrait), path).toEqual([720, 1280]);
    const suffix = path.startsWith("art/story/") ? "1280" : "final";
    const landscape = path.replace("_portrait.jpg", `_${suffix}.jpg`);
    expect(
      jpegSize(readFileSync(new URL(`../${landscape}`, import.meta.url))),
      landscape,
    ).toEqual([1280, 720]);
  }
});

test("八位伴侶的婚禮與男女畢業各有橫直向 CG", () => {
  const weddings = manifest.flatMap(
    (row) => row.match(/cg_wedding_(.*)_portrait\.jpg$/)?.[1] ?? [],
  );
  expect(weddings).toHaveLength(8);
  for (const partner of weddings) {
    expect(weddingCg(partner).landscape).toContain(
      `cg_wedding_${partner}_final.jpg`,
    );
    expect(weddingCg(partner).portrait).toContain(
      `cg_wedding_${partner}_portrait.jpg`,
    );
  }
  for (const [gender, variant] of [
    ["boy", "male"],
    ["girl", "female"],
  ] as const) {
    expect(graduationCg(gender).landscape).toContain(
      `cg_graduation_${variant}_1280.jpg`,
    );
    expect(graduationCg(gender).portrait).toContain(
      `cg_graduation_${variant}_portrait.jpg`,
    );
  }
});
