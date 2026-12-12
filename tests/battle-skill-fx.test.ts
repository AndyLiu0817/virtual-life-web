import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "../art/fx/ringdash/manifest.json";
import { roundAnimation } from "../src/battle-animation";
import { boltVariant, isInkSkill } from "../src/battle-fx";
import { beastRank } from "../src/data/beasts";

describe("靈獸技能資訊", () => {
  it("辨識影和助攻的技能，保留反彈、閃避和一般攻擊的分組", () => {
    const steps = roundAnimation(
      [
        "影・稜衝 −8",
        "反彈 −3",
        "閃稜・環雷 −12",
        "靈能連鎖・木 −5",
        "影・狠招 −9",
        "閃避成功",
      ],
      () => undefined,
      "影",
      "閃稜・環雷",
    );
    expect(steps[0]).toMatchObject({
      actor: "opponent",
      skill: "稜衝",
      reflected: { text: "反彈 −3" },
    });
    expect(steps[1]).toMatchObject({ actor: "ally", skill: "環雷" });
    for (const step of steps.slice(2)) expect(step).not.toHaveProperty("skill");
  });

  it("以固定順序輪替閃電", () => {
    const pattern = () =>
      [0, 1, 2].map((bolt) =>
        [0, 1, 2].map((flash) => boltVariant(bolt, flash)),
      );
    expect(pattern()).toEqual([
      [1, 2, 3],
      [2, 3, 1],
      [3, 1, 2],
    ]);
    expect(pattern()).toEqual(pattern());
  });

  it("只有影作為對手時使用墨環素材", () => {
    expect(isInkSkill("opponent", "影")).toBe(true);
    expect(isInkSkill("opponent")).toBe(false);
    expect(isInkSkill("opponent", "其他")).toBe(false);
    expect(isInkSkill("ally", "影")).toBe(false);
  });

  it.each([
    [1, 1],
    [9, 1],
    [10, 2],
    [19, 2],
    [20, 3],
    [99, 3],
  ])("Lv%i 顯示第 %i 段", (level, stage) => {
    expect(beastRank(level) + 1).toBe(stage);
  });

  it.each(manifest.layers)(
    "$file 與墨環版符合無損 WebP 尺寸",
    ({ file, ink, size }) => {
      for (const name of [file, ink]) {
        const data = readFileSync(
          new URL(`../art/fx/ringdash/${name}`, import.meta.url),
        );
        expect(data.toString("ascii", 0, 4)).toBe("RIFF");
        expect(data.toString("ascii", 8, 12)).toBe("WEBP");
        // VP8X can precede VP8L when a lossless image also carries metadata.
        let chunk = 12;
        while (
          chunk + 8 < data.length &&
          data.toString("ascii", chunk, chunk + 4) !== "VP8L"
        ) {
          const length = data.readUInt32LE(chunk + 4);
          chunk += 8 + length + (length % 2);
        }
        expect(data.toString("ascii", chunk, chunk + 4)).toBe("VP8L");
        expect(data[chunk + 8]).toBe(0x2f);
        const bits = data.readUInt32LE(chunk + 9);
        expect([(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1]).toEqual(
          size,
        );
      }
    },
  );
});
