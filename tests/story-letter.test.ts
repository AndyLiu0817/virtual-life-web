import { expect, test } from "vitest";
import { letterRuns, letterSheet } from "../src/chenxi-tiles/letter";
import { clues } from "../src/data/chenxi-story-script";
import { expandScript } from "../src/game/chenxi-story";

test.each(["hasKey", "noKey"] as const)(
  "線索一 %s 的五句信件合併並拆出簽名",
  (branch) => {
    const lines = expandScript(clues[0], { branches: [branch] });
    const runs = letterRuns(lines);
    expect(runs).toHaveLength(1);
    const [{ start, end }] = runs;
    expect(lines[start - 1].text).toContain("信不長。");
    expect(lines[end + 1].text).toBe("他……早就知道自己可能回不來。");
    expect(end - start + 1).toBe(5);
    const sheet = letterSheet(lines.slice(start, end + 1));
    expect(sheet.paragraphs).toHaveLength(5);
    expect(sheet.paragraphs.at(-1)).toBe("你若過得平安，我就夠了。對不起。");
    expect(sheet.signature).toBe("——爸爸");
  },
);

test("以說話者區分連續的信件，只有最後一行的結尾能成為簽名", () => {
  const paragraphs = ["第一封 ——某人", "沒有簽名。"];
  const lines = [
    ...paragraphs.map((text) => ({ who: "信", text })),
    { who: "旁白", text: "然後我打開第二封。" },
    { who: "信", text: "第二封。－某人" },
  ];
  expect(letterRuns(lines)).toEqual([
    { start: 0, end: 1 },
    { start: 3, end: 3 },
  ]);
  expect(letterSheet(lines.slice(0, 2))).toEqual({ paragraphs });
  expect(letterSheet(lines.slice(3))).toEqual({
    paragraphs: ["第二封。"],
    signature: "——某人",
  });
  expect(letterRuns([])).toEqual([]);
  expect(
    letterRuns([
      { who: "信", text: "主角名字是信", protagonist: true },
      { who: "信", text: "伴侶名字是信", partner: true },
    ]),
  ).toEqual([]);
});
