import { expect, it } from "vitest";
import {
  carryOver,
  chenxiRating,
  endingFlags,
  gradeRating,
  recordChenxiRating,
  scoreRating,
} from "../src/game/campaign";
import { ratingTable } from "../src/data/boss-tuning";
import { jobByName } from "../src/data/chenxi-jobs";
import { stationValue } from "../src/game/chenxi-stations";
import { qualifiedBossFixture } from "./boss-fixtures";

const metrics = { turn: 40, assets: 300000, jobLevel: 3, caught: 4, wins: 15 };
it.each(["turn", "assets", "jobLevel", "caught", "wins"] as const)(
  "評價每一項分界：%s",
  (key) => {
    const table = ratingTable[key];
    for (const [index, [threshold, score]] of table.entries()) {
      expect(scoreRating({ ...metrics, [key]: threshold })[key]).toBe(score);
      const outside = threshold + (key === "turn" ? 1 : -1);
      if (!table.some(([boundary]) => outside === boundary))
        expect(scoreRating({ ...metrics, [key]: outside })[key]).toBe(
          table[index + 1]?.[1] ?? 0,
        );
    }
  },
);
it.each([
  [16, "S"],
  [15, "A"],
  [12, "A"],
  [11, "B"],
  [8, "B"],
  [7, "C"],
] as const)("評價 %s 分為 %s", (score, grade) => {
  expect(gradeRating(score).grade).toBe(grade);
});

it("結算按隻數計，較低及同評價分都保留原紀錄", () => {
  const save = qualifiedBossFixture();
  const first = chenxiRating(save);
  save.chenxi.economy.beastHouse = [
    { id: "b3", species: "qinglv", level: 2, xp: 0 },
    { id: "b2", species: "qinglv", level: 3, xp: 0 },
  ];
  expect(chenxiRating(save).caught).toBe(3);
  const withRating = recordChenxiRating(save, first);
  expect(
    recordChenxiRating(withRating, { ...first, score: first.score + 1 }),
  ).toBe(withRating);
  expect(
    recordChenxiRating(withRating, { ...first, grade: "S", points: 3 }).campaign
      .ratings.chenxi?.grade,
  ).toBe("S");
});

it("只將玩家街區及靈獸格資產變現，帶走收藏與旗標", () => {
  const save = qualifiedBossFixture();
  const name = jobByName(save.chenxi.job).name;
  const lot = {
    id: "b23",
    owner: "player",
    species: "xishu",
    level: 15,
    xp: 3,
    invested: 500,
  };
  save.chenxi.economy.lots = {
    "1": lot,
    "2": { ...lot, id: "b24", owner: "rival", invested: 9999 },
  };
  save.chenxi.districts["3"] = { owner: "rival", level: 1, invested: 9999 };
  save.chenxi.shadow.cash = 999999;
  save.chenxi.hand = ["power"];
  save.chenxi.shadow.wavered = true;
  expect(carryOver(save)).toMatchObject({
    stats: save.stats,
    cash: save.cash + 150000 + stationValue(lot) + lot.invested,
    job: name,
    jobLevel: 2,
    cards: save.cards,
    hand: ["power"],
    items: save.chenxi.economy.items,
    gear: save.chenxi.economy.gear,
    spouse: null,
    beasts: [
      save.chenxi.beast,
      { id: lot.id, species: "xishu", level: 15, xp: 3 },
    ],
    flags: endingFlags(save),
  });
});
