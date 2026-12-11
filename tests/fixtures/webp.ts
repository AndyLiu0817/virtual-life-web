import { expect } from "vitest";

export function transparentWebpSize(bytes: Buffer, codec: "VP8X" | "VP8L") {
  expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
  expect(bytes.toString("ascii", 8, 16)).toBe(`WEBP${codec}`);
  if (codec === "VP8L") {
    expect(bytes[20]).toBe(0x2f);
    const header = bytes.readUInt32LE(21);
    expect((header >>> 28) & 1).toBe(1);
    return [(header & 0x3fff) + 1, ((header >>> 14) & 0x3fff) + 1];
  }
  expect(bytes[20] & 0x10).toBe(0x10);
  return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1];
}
