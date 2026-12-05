import { expect, it } from "vitest";
import { chenxiBoard } from "../src/data/chenxi-board";
import { chenxiStory } from "../src/data/chenxi-story";
import {
  clues,
  dreams,
  familyBranches,
  familyIntro,
  familySupport,
  visit,
  wedding,
} from "../src/data/chenxi-story-script";
import { enterChenxi } from "../src/game/chenxi";
import {
  expandScript,
  fillScript,
  storyLanding,
} from "../src/game/chenxi-story";
import { story } from "../src/game/main-story";
import { createSave, type Save } from "../src/game/saves";

const city = enterChenxi(
  createSave({
    name: "林小晴",
    gender: "girl",
    birthday: { month: 3, day: 14 },
    bloodType: "A",
  }),
);

it("三格依序推進夢境與線索，覺醒後不補夢", () => {
  const atBoundary = { ...city, turn: 30 };
  let save = atBoundary;
  for (const [index, tile] of chenxiStory.tiles.entries()) {
    expect(chenxiBoard.tiles[tile].kind).toBe("story");
    const result = storyLanding({ ...save, boardTile: tile });
    expect(result.scenes).toEqual([dreams[index]]);
    save = result.save;
    expect(save.chenxi.story.dreamsSeen).toBe(index + 1);
    expect(save.chenxi.clues).toBe(0);
  }
  expect(storyLanding(save)).toMatchObject({
    save,
    notice: chenxiStory.noDream,
  });
  save = {
    ...atBoundary,
    chenxi: { ...city.chenxi, story: { ...city.chenxi.story, awakened: true } },
  };
  for (let index = 0; index < chenxiStory.clues; index++) {
    const result = storyLanding(save);
    expect(result.scenes).toEqual(
      index === 0 ? [clues[index], visit] : [clues[index]],
    );
    save = result.save;
    expect(save.chenxi.clues).toBe(index + 1);
    expect(save.chenxi.story.dreamsSeen).toBe(0);
  }
  expect(storyLanding(save)).toMatchObject({
    save,
    notice: chenxiStory.noClue,
  });
  expect(
    storyLanding({
      ...city,
      chenxi: {
        ...city.chenxi,
        story: { ...city.chenxi.story, awakened: true },
      },
    }).scenes,
  ).toEqual([clues[0], visit]);
});

it.each([
  ["universityGraduate", story.map(({ id }) => id), "hasKey", "has18th", false],
  ["universityGraduate", [], "hasKey", "no18th", false],
  ["universityExamFail", [], "noKey", "no18th", true],
  [null, [], "noKey", "no18th", true],
] as const)(
  "從保留的結局資料判斷鑰匙和郵票 (%s)",
  (ending, fragments, key, postcard, boxBrought) => {
    const save: Save = {
      ...city,
      chenxi: {
        ...city.chenxi,
        story: { ...city.chenxi.story, awakened: true },
      },
      ending,
      storyFragments: [...fragments],
    };
    const outcome = storyLanding(save);
    expect(outcome.vars.branches).toEqual([key, postcard, "female"]);
    expect(outcome.save.chenxi.story.boxBrought).toBe(boxBrought);
    const first = expandScript(clues[0], outcome.vars);
    expect(first.some(({ text }) => text.includes("鐵盒送到店裡"))).toBe(
      boxBrought,
    );
    expect(first.some(({ text }) => text.includes("發行年份"))).toBe(
      postcard === "has18th",
    );
    expect(
      expandScript(clues[2], outcome.vars).some(({ who }) => who === "蔡伯"),
    ).toBe(postcard === "has18th");
  },
);

it("展開姓名、姓氏、生日與對象，未知欄位輸出空字串", () => {
  const pattern = "{主角}/{主角姓}/{主角生日}/{戀人}/{未知}";
  expect(
    fillScript(pattern, {
      name: "王",
      birthday: { month: 1, day: 1 },
      partner: "小晴",
    }),
  ).toBe("王/王/1月1日/小晴/");
  expect(
    fillScript(pattern, { name: "林小晴", birthday: { month: 12, day: 31 } }),
  ).toBe("林小晴/林/12月31日//");
  const scenes = [
    ...dreams,
    ...clues,
    visit,
    familyIntro,
    familyBranches.told,
    familyBranches.silent,
    { ...familyIntro, lines: familySupport },
    wedding,
  ];
  const allBranches = [
    "hasKey",
    "noKey",
    "has18th",
    "no18th",
    "male",
    "female",
  ] as const;
  expect(
    scenes.map(
      (scene) => expandScript(scene, { branches: allBranches }).length,
    ),
  ).toEqual([8, 6, 6, 44, 28, 19, 7, 4, 11, 7, 4, 12]);
  for (const scene of scenes)
    for (const line of expandScript(scene, { branches: allBranches })) {
      expect(line.who).not.toContain("{");
      expect(line.text).not.toContain("{");
    }
});

it("附錄逐場保留說話者次序，線索與婚禮依原順序收錄所有分支", () => {
  const symbols = new Map([
    ["旁白", "旁"],
    ["父親", "父"],
    ["蔡伯", "蔡"],
    ["老林", "林"],
    ["阿源伯", "源"],
    ["主角", "主"],
    ["信", "信"],
    ["{戀人}", "戀"],
  ]);
  const speakers = (scene: (typeof dreams)[number]) =>
    scene.lines
      .flatMap((entry) => ("branch" in entry ? entry.lines : [entry]))
      .map(({ who }) => symbols.get(who) ?? who)
      .join("");
  expect(dreams.map(speakers)).toEqual([
    "旁旁父父旁旁旁旁",
    "旁旁旁旁旁旁",
    "旁旁旁旁旁旁",
  ]);
  expect(speakers(clues[0])).toBe(
    "旁蔡蔡蔡蔡蔡" +
      "主旁" +
      "蔡旁林旁" +
      "旁旁蔡旁旁旁旁旁主蔡蔡蔡旁" +
      "信信信信信" +
      "主蔡蔡" +
      "旁蔡蔡蔡" +
      "蔡蔡" +
      "蔡蔡蔡旁旁",
  );
  expect(speakers(visit)).toBe("旁林林林林林旁");
  expect(speakers(clues[1])).toBe(
    "旁旁源源源主" + "源".repeat(10) + "旁" + "源".repeat(8) + "主源源",
  );
  expect(speakers(clues[2])).toBe(
    "旁".repeat(6) + "主" + "旁".repeat(6) + "蔡林林蔡林林",
  );
  expect(speakers(familyIntro)).toBe("旁戀戀旁");
  expect(speakers(familyBranches.told)).toBe("主主主主戀旁戀戀主戀旁");
  expect(speakers(familyBranches.silent)).toBe("主戀戀戀戀旁旁");
  expect(familySupport.map(({ who }) => who)).toEqual(Array(4).fill("{戀人}"));
  expect(speakers(wedding)).toBe("旁旁旁旁戀主戀旁主戀旁旁");
});
