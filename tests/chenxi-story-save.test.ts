import { expect, it } from "vitest";
import { enterChenxi } from "../src/game/chenxi";
import { storyDefaults } from "../src/game/chenxi-story-schema";
import { createSave, exportSave, importSave } from "../src/game/saves";

const city = enterChenxi(
  createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
);

it("舊的晨曦市存檔及起點快照自動補預設，婚姻仍為 null", () => {
  const old = JSON.parse(exportSave(city));
  delete old.chenxi.story;
  delete old.chenxiStart.chenxi.story;
  const restored = importSave(JSON.stringify(old));
  expect(restored).toEqual(city);
  expect(restored.chenxi.story).toEqual(storyDefaults());
  expect(restored.marriage).toBeNull();
});

it("婚姻與劇情旗標可完整匯出再匯入", () => {
  const save = {
    ...city,
    spouse: "chen_boyu",
    marriage: { turn: 14, partner: "chen_boyu" },
    chenxi: {
      ...city.chenxi,
      story: {
        ...city.chenxi.story,
        familyChoice: "told" as const,
        boxBrought: true,
      },
    },
  };
  expect(importSave(exportSave(save))).toEqual(save);
});
