import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { stockIcon, stockIconUrl } from "../src/chenxi-tiles/stock-icon";
import { stockIds } from "../src/data/chenxi-stocks";
import { transparentWebpSize } from "./fixtures/webp";

const hashes = {
  chenguang: "a36beb19ef8c86c2ce5342e5fc0628f9",
  shuxiang: "756ba0c3dd784bf379ee7c240cdbfbc0",
  laogang: "4c41d5c00a4adf21536f25d79a167844",
  xingguang: "050d3a71e1201f45ca7a40b98fe808d1",
  tianxing: "e6677e846f92b670a53fde216e24edd1",
};
const directory = new URL("../src/chenxi-tiles/stock-icons/", import.meta.url);

test.each(stockIds)("%s 使用核可的透明 WebP", (id) => {
  const bytes = readFileSync(new URL(`stock_${id}.webp`, directory));
  expect(createHash("md5").update(bytes).digest("hex")).toBe(hashes[id]);
  expect(transparentWebpSize(bytes, "VP8X")).toEqual([256, 256]);
  const url = `/src/chenxi-tiles/stock-icons/stock_${id}.webp`;
  expect(stockIconUrl(id)).toBe(url);
  expect(stockIcon(id)).toBe(
    `<img class="chenxi-stock-icon" src="${url}" alt="" width="48" height="48" decoding="async">`,
  );
});

test("圖示目錄只有五區股票，未知代碼退回文字", () => {
  expect(readdirSync(directory).sort()).toEqual(
    stockIds.map((id) => `stock_${id}.webp`).sort(),
  );
  expect(stockIconUrl("missing")).toBeUndefined();
  expect(stockIcon("missing")).toBe("");
});
