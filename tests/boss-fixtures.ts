import { districtTileIds } from "../src/data/chenxi-board";
import { enterChenxi } from "../src/game/chenxi";
import { createSave, type Save } from "../src/game/saves";

const city = enterChenxi({
  ...createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
  stage: "graduated",
  education: "university",
  ending: "universityGraduate",
  cash: 1000,
});

export const bossFixture = (
  level = 8,
  species: NonNullable<Save["chenxi"]["beast"]>["species"] = "qinglv",
): Save => ({
  ...structuredClone(city),
  turn: 25,
  chenxi: {
    ...structuredClone(city.chenxi),
    introSeen: true,
    beast: { id: "b1", species, level, xp: 0 },
    party: [{ id: "b1", species, level, xp: 0 }],
    beastSeq: 1,
    story: {
      ...city.chenxi.story,
      awakened: true,
      shadowIntroSeen: true,
      gangChoice: "refuse",
    },
  },
});

export const qualifiedBossFixture = (
  level = 8,
  species?: NonNullable<Save["chenxi"]["beast"]>["species"],
): Save => {
  const save = bossFixture(level, species);
  return {
    ...save,
    chenxi: {
      ...save.chenxi,
      jobLevel: 2,
      clues: 3,
      quests: {
        ...save.chenxi.quests,
        completed: ["occupy-west"],
      },
      districts: Object.fromEntries(
        districtTileIds
          .slice(0, 3)
          .map((id) => [id, { owner: "player", level: 1, invested: 50000 }]),
      ),
    },
  };
};
