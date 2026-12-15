import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const assets = readFileSync(
  new URL("./fixtures/batch4-assets.txt", import.meta.url),
  "utf8",
)
  .trim()
  .split("\n")
  .map((row) => row.split(" "));

function dimensions(bytes: Buffer) {
  const header = bytes.toString("ascii", 8, 16);
  if (header === "WEBPVP8X")
    return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1];
  if (header === "WEBPVP8L") {
    const packed = bytes.readUInt32LE(21);
    return [(packed & 0x3fff) + 1, ((packed >>> 14) & 0x3fff) + 1];
  }
  expect(header).toBe("WEBPVP8 ");
  return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
}

test("批次四清單包含 133 個不同檔案", () => {
  expect(assets).toHaveLength(133);
  expect(new Set(assets.map(([path]) => path)).size).toBe(133);
});

test.each(assets)("%s 尺寸與 MD5 符合原始素材", (path, size, count, md5) => {
  const bytes = readFileSync(new URL(`../${path}`, import.meta.url));
  expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
  expect(dimensions(bytes).join("x")).toBe(size);
  expect(`${bytes.length}B`).toBe(count);
  expect(createHash("md5").update(bytes).digest("hex")).toBe(md5);
});
