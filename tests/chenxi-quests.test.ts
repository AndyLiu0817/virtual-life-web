import { expect, it } from "vitest";
import { districtTileIds } from "../src/data/chenxi-board";
import { chenxiStation } from "../src/data/chenxi-economy";
import { fatherChainIds, questTuning } from "../src/data/chenxi-quests";
import { enterChenxi } from "../src/game/chenxi";
import {
  boardAssets,
  progress,
  progressGap,
  progressLabel,
  progressMet,
} from "../src/game/chenxi-progress";
import {
  acceptQuest,
  availableQuests,
  evaluateQuests,
  recordMinigameTier,
} from "../src/game/chenxi-quests";
import { announceBoss } from "../src/game/boss-flow";
import {
  createSave,
  exportSave,
  importSave,
  type Save,
} from "../src/game/saves";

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
  cash: 80000,
});

it("舊存檔會補上委託預設，匯出再匯入仍保留進行中委託", () => {
  const raw = JSON.parse(exportSave(city));
  delete raw.chenxi.quests;
  delete raw.chenxiStart.chenxi.quests;
  const restored = importSave(JSON.stringify(raw));
  expect(restored.chenxi.quests).toEqual(city.chenxi.quests);
  const accepted = acceptQuest(city, "return-start");
  expect(importSave(exportSave(accepted)).chenxi.quests.active).toHaveLength(1);
});

it("同時最多兩張委託，父親任務鏈要依序解鎖", () => {
  expect(availableQuests(city).map(({ id }) => id)).toContain("father-return");
  expect(availableQuests(city).map(({ id }) => id)).not.toContain(
    "father-game",
  );
  const two = acceptQuest(acceptQuest(city, "return-start"), "occupy-west");
  expect(two.chenxi.quests.active).toHaveLength(questTuning.maxActive);
  expect(availableQuests(two)).toEqual([]);
  expect(acceptQuest(two, "beat-shadow")).toBe(two);
});

it("回到起點、佔領街區、小遊戲 S、打敗影與收服火屬性能完成並發獎", () => {
  let save = acceptQuest({ ...city, boardTile: 0 }, "return-start");
  save = evaluateQuests({ ...save, boardTile: 3 }).save;
  save = evaluateQuests({ ...save, boardTile: 0 }).save;
  expect(save.chenxi.quests.completed).toContain("return-start");
  expect(save.chenxi.economy.items.lunchbox).toBe(2);

  save = acceptQuest(save, "occupy-west");
  save = evaluateQuests({
    ...save,
    chenxi: {
      ...save.chenxi,
      districts: {
        ...save.chenxi.districts,
        [districtTileIds[0]]: { owner: "player", level: 1, invested: 20000 },
      },
    },
  }).save;
  expect(save.chenxi.quests.completed).toContain("occupy-west");
  expect(save.chenxi.economy.items.beefnoodle).toBe(1);

  save = acceptQuest(save, "minigame-s");
  save = evaluateQuests(recordMinigameTier(save, "S")).save;
  expect(save.chenxi.quests.completed).toContain("minigame-s");
  expect(save.chenxi.mapHand).toContain("freeze");

  save = acceptQuest(save, "beat-shadow");
  save = evaluateQuests({
    ...save,
    chenxi: {
      ...save.chenxi,
      shadow: { ...save.chenxi.shadow, wins: save.chenxi.shadow.wins + 1 },
    },
  }).save;
  expect(save.chenxi.hand).toContain("blaze");

  save = acceptQuest(
    {
      ...save,
      chenxi: {
        ...save.chenxi,
        beast: { id: "b1", species: "qinglv", level: 1, xp: 0 },
        party: [{ id: "b1", species: "qinglv", level: 1, xp: 0 }],
      },
    },
    "capture-fire",
  );
  save = evaluateQuests({
    ...save,
    chenxi: {
      ...save.chenxi,
      party: [
        ...save.chenxi.party,
        { id: "b2", species: "shuoxin", level: 1, xp: 0 },
      ],
    },
  }).save;
  expect(save.chenxi.quests.completed).toContain("capture-fire");
});

it("逾期委託會失敗，之後仍可再接", () => {
  const accepted = acceptQuest(city, "return-start");
  const expired = evaluateQuests(
    { ...accepted, turn: accepted.chenxi.quests.active[0].deadlineTurn },
    { deadlines: true },
  );
  expect(expired.save.chenxi.quests.active).toEqual([]);
  expect(expired.save.chenxi.quests.failed).toContain("return-start");
  expect(expired.notices[0].title).toContain("逾期");
  expect(availableQuests(expired.save).map(({ id }) => id)).toContain(
    "return-start",
  );
});

it("父親任務鏈完成後給護符，過關條件含總資產與委託", () => {
  let save: Save = city;
  for (const id of fatherChainIds) {
    save = acceptQuest(save, id);
    if (id === "father-return") {
      save = evaluateQuests({ ...save, boardTile: 4 }).save;
      save = evaluateQuests({ ...save, boardTile: 0 }).save;
    } else if (id === "father-game")
      save = evaluateQuests(recordMinigameTier(save, "S")).save;
    else
      save = evaluateQuests({
        ...save,
        chenxi: {
          ...save.chenxi,
          shadow: { ...save.chenxi.shadow, wins: save.chenxi.shadow.wins + 1 },
        },
      }).save;
  }
  expect(save.chenxi.quests.chainComplete).toBe(true);
  expect(save.chenxi.quests.fatherCharm).toBe(true);
  expect(save.chenxi.clues).toBe(1);

  const conditions = progress(save);
  expect(conditions.map(({ label }) => label)).toEqual([
    "職級",
    "街區",
    "父親線索",
    "總資產",
    "委託",
  ]);
  expect(progressLabel(conditions[3], save)).toContain("影");
  expect(progressGap(conditions[3])).toMatch(/總資產/);
  expect(boardAssets(save, "player")).toBeGreaterThan(
    boardAssets(save, "shadow"),
  );
});

it("總資產計入駐守靈獸投資與招牌店", () => {
  const before = boardAssets(city, "player");
  const invested: Save = {
    ...city,
    chenxi: {
      ...city.chenxi,
      districts: {
        ...city.chenxi.districts,
        1: { owner: "player", level: 1, invested: 20000 },
      },
      economy: {
        ...city.chenxi.economy,
        lots: {
          ...city.chenxi.economy.lots,
          1: {
            id: "lot-1",
            species: "qinglv",
            level: 5,
            xp: 0,
            owner: "player",
            invested: 8000,
          },
        },
        signboards: {
          ...city.chenxi.economy.signboards,
          晨光西町: { owner: "player", invested: 20000 },
        },
      },
    },
  };
  expect(city.chenxi.districts[1]).toBeUndefined();
  expect(boardAssets(invested, "player")).toBe(
    before + 20000 + 5 * chenxiStation.valuePerLevel + 8000 + 20000,
  );
});

it("總資產未超過影或尚未完成委託時，魔王不會登場", () => {
  const ready: Save = {
    ...city,
    cash: 1000,
    chenxi: {
      ...city.chenxi,
      jobLevel: 2,
      clues: 3,
      districts: Object.fromEntries(
        districtTileIds
          .slice(0, 3)
          .map((id) => [id, { owner: "player", level: 1, invested: 50000 }]),
      ),
    },
  };
  expect(progressMet(ready)).toBe(false);
  expect(announceBoss(ready)).toBe(ready);
  const wealthy = {
    ...ready,
    cash: 200000,
    chenxi: {
      ...ready.chenxi,
      quests: { ...ready.chenxi.quests, completed: ["occupy-west"] },
    },
  };
  expect(progressMet(wealthy)).toBe(true);
  expect(announceBoss(wealthy).chenxi.boss.phase).toBe("ready");
});
