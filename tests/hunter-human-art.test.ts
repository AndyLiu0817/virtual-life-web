import { jpegSize } from "./fixtures/jpeg";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import {
  hunterArrival,
  hunterCg,
  hunterCgVariants,
  hunterExpression,
  hunterExpressions,
  hunterPortrait,
  hunterStand,
  hunterTransformation,
  preloadHunterImage,
  waitForHunterCg,
} from "../src/chenxi-tiles/hunter-art";
import { bossScene, repeatDefeat } from "../src/data/boss-script";
import { expandScript } from "../src/game/chenxi-story";

const manifest = `
3a401d2480002c795b66a6c17fb90fb0  art/story/cg_boss_entrance_female_portrait.jpg
d236644a8d48d5e96bd25fdabab525ec  art/story/cg_boss_entrance_male_portrait.jpg
13573b0ba72088a4f0d3e880ae0892af  art/story/cg_boss_transform_female_portrait.jpg
cf5ed2eb4596a67ada2f9353a304ab2c  art/story/cg_boss_transform_male_portrait.jpg
a7c2b3ae45b244cd23aacc9bceac7e19  art/story/cg_chenxi_failure_female_portrait.jpg
6bb23d52539b645098061547edfabf46  art/story/cg_chenxi_failure_male_portrait.jpg
2e817e8e9b2dd0a406a7d032000a174d  art/story/cg_boss_entrance_female_1280.jpg
01fea40e65dcee4674c2e5250ecf2f9a  art/story/cg_boss_entrance_male_1280.jpg
de6e1ad55a800a07415b155c6c4f780b  art/story/cg_boss_transform_female_1280.jpg
5aa60823d09a8a14720afff6a6397091  art/story/cg_boss_transform_male_1280.jpg
602c10fc22f978520b5e571e072a6850  art/story/cg_chenxi_failure_female_1280.jpg
5307f7928bc67c42bb1891b886271b72  art/story/cg_chenxi_failure_male_1280.jpg
cc6e440c7a2c24f75bb530c9304843d9  src/chenxi-tiles/hunter-art/README.md
498ad26777a9a1198094ba1bf199eff9  src/chenxi-tiles/hunter-art/hunter-calm.webp
4b67715475c4fb669e388c96ef59699e  src/chenxi-tiles/hunter-art/hunter-smirk.webp
b01776f26d6eece1f1bdf6d34f5dabc5  src/chenxi-tiles/hunter-art/hunter-stand-frames.json
fc3da84d906cb89d21387a8d56c23dab  src/chenxi-tiles/hunter-art/hunter-stand.webp
4fdc34eea87fcf4ee783eb5d468a4c11  src/chenxi-tiles/hunter-art/hunter-stern.webp
2995350b2556945a724c956623a239b5  src/chenxi-tiles/hunter-art/preview/hunter_human_sheet.jpg
f571633110f7265d6833ed161a150582  src/chenxi-tiles/hunter-art/preview/mock_1280x800_portrait.jpg
6dc2702e5e7ec9c92eb6f5be633dc50d  src/chenxi-tiles/hunter-art/preview/mock_390x844_standing_slot.jpg
1089ad114abbae50857b7e673619c58a  src/chenxi-tiles/hunter-art/preview/portraits_vs_shadow.jpg
7b6e506ca4259009d1f50547e0d89de5  src/chenxi-tiles/hunter-art/preview/story_cgs_overview.jpg
`.trim();

function webpSize(bytes: Buffer) {
  expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
  expect(bytes.toString("ascii", 8, 16)).toBe("WEBPVP8X");
  expect(bytes[20] & 0x10).toBe(0x10);

  const chunks = [];
  for (let offset = 12; offset + 8 <= bytes.length;) {
    chunks.push(bytes.toString("ascii", offset, offset + 4));
    const length = bytes.readUInt32LE(offset + 4);
    offset += 8 + length + (length % 2);
  }
  expect(chunks).toEqual(expect.arrayContaining(["VP8X", "ALPH", "VP8 "]));
  return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1];
}

test("23 項核可素材的 MD5、尺寸與 WebP 格式符合規格", () => {
  expect(manifest.split("\n")).toHaveLength(23);
  for (const row of manifest.split("\n")) {
    const [md5, file] = row.split("  ");
    const bytes = readFileSync(new URL(`../${file}`, import.meta.url));
    expect(createHash("md5").update(bytes).digest("hex"), file).toBe(md5);
    if (file.endsWith(".webp"))
      expect(webpSize(bytes), file).toEqual(
        file.endsWith("hunter-stand.webp") ? [640, 1160] : [256, 492],
      );
    if (file.startsWith("art/story/"))
      expect(jpegSize(bytes), file).toEqual(
        file.endsWith("_portrait.jpg") ? [720, 1280] : [1280, 720],
      );
  }
});

test("人形完整台詞皆有明確對照，未知台詞預設 calm", () => {
  const intro = ["introAccepted", "introRefused"] as const;
  const transform = expandScript(bossScene("transform", "transform"), {});
  const human = [
    ...intro.map((branch) => bossScene("intro", "introCommon", branch)),
    bossScene("opening", "opening"),
    bossScene("rematch", "rematch"),
    bossScene("defeat", "defeat"),
    repeatDefeat(),
    bossScene("failure", "failure"),
  ].flatMap((scene) => expandScript(scene, { name: "小晴", beast: "青律" }));
  human.push(
    ...transform.slice(
      0,
      transform.findIndex(({ text }) => text.startsWith(hunterTransformation)),
    ),
  );
  const mapped = new Set<string>();

  const expected = {
    calm: `
找到了。
聽話，今晚還能留一個完整的。
影。讓開。我來驗這塊材料夠不夠格。
願意不夠。我要看你值不值得被收。
第一場，用我的獸就夠了。
你的羈絆、你的卡片、你查到的那些小秘密——
開始。
時間到了。
還不到帶走的時候。留下你，比現在收走更有用。
五個回合。我給你這點時間站起來。
時間用完了。
新覺醒者若收不乾淨，會壞了這座城市的規矩。
靈能已封。普通人比較長壽。
`,
    smirk: `
影說你願意過來。有意思。
原來還有一點意思。
`,
    stern: `
新覺醒者。把人，還有那隻獸，都交出來。
退隱的人，站在旁邊就好。這不是你的場子。
把你的獸派出來。贏了再談位置，輸了——也一樣會被帶走。
材料就是材料。點頭，不能改變這件事。
今晚都會算進去。別指望我可憐你。
這次，把上次沒打完的，一次收掉。
那我就認真一點。
就這點程度。
下一次，不會再手下留情。
再給你一次。別以為還有很多次
不必等。
別再追了。你父親的事，從五歲那年以後，本來就不屬你管。
`,
  };
  for (const expression of ["calm", "smirk", "stern"] as const) {
    expect(hunterPortrait(expression)).toContain(`hunter-${expression}.webp`);
    const lines = expected[expression].trim().split("\n");
    expect(hunterExpressions[expression]).toEqual(lines);
    for (const text of lines) {
      expect(mapped.has(text), text).toBe(false);
      mapped.add(text);
      expect(hunterExpression(text), text).toBe(expression);
    }
  }
  expect(hunterStand()).toContain("hunter-stand.webp");
  expect(mapped).toEqual(
    new Set(
      human.filter(({ who }) => who === "追獵者").map(({ text }) => text),
    ),
  );
  expect(hunterExpression("原來還有一點意思")).toBe("calm");
});

test("三組 CG 依主角性別回傳對應網址", () => {
  for (const name of [
    "boss_entrance",
    "boss_transform",
    "chenxi_failure",
  ] as const) {
    expect(hunterCg(name, "boy")).toContain(`cg_${name}_male_1280.jpg`);
    expect(hunterCg(name, "girl")).toContain(`cg_${name}_female_1280.jpg`);
    for (const [gender, variant] of [
      ["boy", "male"],
      ["girl", "female"],
    ] as const) {
      const cg = hunterCgVariants(name, gender);
      expect(cg.landscape).toBe(hunterCg(name, gender));
      expect(cg.portrait).toContain(`cg_${name}_${variant}_portrait.jpg`);
    }
  }
});

test("兩個登場分支與變身場次各有唯一切換點", () => {
  for (const part of ["introRefused", "introAccepted"] as const)
    expect(
      expandScript(bossScene("intro", "introCommon", part), {}).filter(
        ({ text }) => text.startsWith("地面輕輕震了一下"),
      ),
    ).toHaveLength(1);
  expect(
    expandScript(bossScene("transform", "transform"), {}).filter(({ text }) =>
      text.startsWith("人形裂開"),
    ),
  ).toHaveLength(1);
  expect(hunterArrival).toBe("地面輕輕震了一下");
  expect(hunterTransformation).toBe("人形裂開");
});

test("CG 等待上限為 800 ms，逾時時仍保持該場的退路", async () => {
  vi.useFakeTimers();
  let finish!: () => void;
  vi.stubGlobal(
    "Image",
    class {
      src = "";
      decode() {
        return new Promise<void>((resolve) => {
          finish = resolve;
        });
      }
    },
  );
  try {
    const preload = preloadHunterImage("/slow-hunter-cg.jpg");
    const complete = vi.fn();
    const ready = waitForHunterCg(preload).then(complete);
    await vi.advanceTimersByTimeAsync(799);
    expect(complete).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await ready;
    expect(complete).toHaveBeenCalledExactlyOnceWith(false);
    finish();
    await preload.done;
    expect(await waitForHunterCg(preload)).toBe(true);
  } finally {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
