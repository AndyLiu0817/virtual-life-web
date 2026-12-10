import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import frames from "../art/boss/hunter/hunter_body_frames.json";
import { bossTuning } from "../src/data/boss-tuning";

const { hunter_body: body } = frames;

test("定稿五姿是共用 1200×780 畫布及 760 基線的無損 WebP", () => {
  expect(body.canvas).toEqual([1200, 780]);
  expect(body.baseline_y).toBe(760);
  expect(Object.keys(body.frames)).toEqual(Object.keys(body.poses));
  expect(Object.keys(body.poses)).toHaveLength(5);
  for (const description of Object.values(body.poses)) {
    const [name] = description.split(" — ");
    const file = new URL(`../art/boss/hunter/${name}`, import.meta.url);
    const bytes = readFileSync(file);
    expect(bytes.toString("ascii", 8, 16), name).toBe("WEBPVP8L");
    expect(bytes[20], name).toBe(0x2f);
    const header = bytes.readUInt32LE(21);
    // VP8L stores width − 1 and height − 1 in two 14-bit fields.
    expect(
      [(header & 0x3fff) + 1, ((header >>> 14) & 0x3fff) + 1],
      name,
    ).toEqual(body.canvas);
  }
});

test("boss tuning 的五個路徑指向定稿設定的檔案", () => {
  const paths = bossTuning.art.hunterBody;
  expect(Object.keys(paths)).toEqual(Object.keys(body.poses));
  for (const [pose, path] of Object.entries(paths)) {
    expect(path).toBe(
      `art/boss/hunter/${body.poses[pose as keyof typeof body.poses].split(" — ")[0]}`,
    );
    expect(
      readFileSync(new URL(`../${path}`, import.meta.url)).length,
    ).toBeGreaterThan(0);
  }
});
