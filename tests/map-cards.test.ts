import { restartChenxi, withOutcome } from "../src/game/boss-flow";
import { describe, expect, it } from "vitest";
import { battleCards, cardIds } from "../src/data/battle-cards";
import {
  battleCardPrices,
  cardDrawWeights,
  cardGrades,
  mapCardPrices as cardPrices,
  drawGraded,
} from "../src/data/card-grades";
import { mapCards, mapCardIds } from "../src/data/map-cards";
import { drawCard, drawMapCard, drawnCard } from "../src/game/card-draw";
import { enterChenxi, chenxiStep, finishChenxiTurn } from "../src/game/chenxi";
import {
  fixedDicePreview,
  jobDestinations,
  mapCardDice,
  mapCardDestination,
  mapCardRestriction,
  mapCardSteps,
  nearestMetro,
  playMapCard,
  recallMapCard,
  reverseChenxiStep,
} from "../src/game/chenxi-map-cards";
import { shadowTurn } from "../src/game/chenxi-shadow";
import { settleCommute } from "../src/game/chenxi-commute";
import {
  originalPrice,
  buyPrice,
  buyProduct,
  drawShopCards,
  drawShopMapCards,
} from "../src/game/chenxi-shop";
import { SAVE_VERSION, exportSave, importSave } from "../src/game/saves";
import { bossFixture } from "./boss-fixtures";

const zero = () => 0;
const city = bossFixture();
const cardValues = [
  ...cardIds.map((id) => battleCards[id]),
  ...Object.values(mapCards),
];

describe("地圖卡與等級", () => {
  it("59 張卡的名稱、類別與分布符合資料表", () => {
    expect(cardIds).toHaveLength(35);
    expect(mapCardIds).toHaveLength(24);
    expect(new Set([...cardIds, ...mapCardIds]).size).toBe(59);
    expect(cardValues.every(({ name }) => [...name].length <= 4)).toBe(true);
    expect(
      cardGrades.map(
        (grade) => cardValues.filter((card) => card.grade === grade).length,
      ),
    ).toEqual([10, 12, 11, 11, 9, 4, 2]);
    expect(
      ["移動", "陷害", "防禦"].map(
        (category) =>
          Object.values(mapCards).filter((card) => card.category === category)
            .length,
      ),
    ).toEqual([8, 10, 6]);
    expect(
      cardIds.filter((id) => battleCardPrices[battleCards[id].grade]),
    ).toHaveLength(32);
    expect(
      mapCardIds.filter((id) => cardPrices[mapCards[id].grade]),
    ).toHaveLength(19);
  });

  it.each([
    ["swiftshoes", 2000, 1800],
    ["twinroll", 3000, 2700],
    ["backdoor", 6000, 5400],
    ["fixeddice", 12000, 10800],
  ] as const)("地圖卡 %s 按定價出售，門市享九折", (id, price, discounted) => {
    const product = { kind: "mapCard", id } as const;
    expect(originalPrice(product)).toBe(price);
    expect(buyPrice("助理", product)).toBe(price);
    expect(buyPrice("門市", product)).toBe(discounted);
    const save = {
      ...city,
      cash: discounted,
      chenxi: { ...city.chenxi, job: "門市" as const },
    };
    expect(buyProduct(save, product).cash).toBe(0);
  });

  it("混合抽卡符合等級機率，掉落與經過起點使用各自的限制", () => {
    let seed = 9347;
    const random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    const counts = Object.fromEntries(cardGrades.map((grade) => [grade, 0]));
    const seen = new Set();
    const dropGrades = new Set();
    const startGrades = new Set();
    for (let i = 0; i < 20000; i++) {
      const draw = drawCard(random);
      counts[drawnCard(draw).grade]++;
      seen.add(draw.id);
      dropGrades.add(drawnCard(drawCard(random, true)).grade);
      startGrades.add(mapCards[drawMapCard(random, true)].grade);
    }
    expect(seen.size).toBe(59);
    expect(dropGrades).toEqual(new Set(["D", "C", "B", "A", "S"]));
    expect(startGrades).toEqual(new Set(["D", "C", "B"]));
    for (const grade of cardGrades)
      expect(
        Math.abs(counts[grade] / 200 - cardDrawWeights[grade]),
      ).toBeLessThan(1);
    expect(
      drawGraded(["SSS"] as const, (grade) => grade, cardDrawWeights, zero),
    ).toBe("SSS");
    expect(drawGraded([], () => "D", cardDrawWeights, zero)).toBeUndefined();
  });

  it("道具店各抽六張、無重複、購買只更新對應手牌", () => {
    const battle = drawShopCards(zero);
    const map = drawShopMapCards(zero);
    expect(new Set(battle).size).toBe(6);
    expect(new Set(map).size).toBe(6);
    expect(battle.every((id) => battleCardPrices[battleCards[id].grade])).toBe(
      true,
    );
    expect(map.every((id) => cardPrices[mapCards[id].grade])).toBe(true);
    const save = { ...city, cash: 100000 };
    const bought = buyProduct(save, { kind: "mapCard", id: map[0] });
    expect(bought.chenxi.hand).toEqual(save.chenxi.hand);
    expect(bought.chenxi.mapHand).toEqual([...save.chenxi.mapHand, map[0]]);
    const both = buyProduct(bought, { kind: "card", id: battle[0] });
    expect(both.chenxi.hand).toEqual([...save.chenxi.hand, battle[0]]);
    expect(both.chenxi.mapHand).toEqual(bought.chenxi.mapHand);
  });

  it("開局發牌一次，前進到起點才發牌，影與通勤將卡寫入對應手牌", () => {
    const fresh = enterChenxi({
      ...city,
      stage: "graduated",
      chenxiStart: null,
      chenxi: { ...city.chenxi, mapHand: [] },
    });
    expect(fresh.chenxi.mapHand).toEqual(["swiftshoes", "shield"]);
    expect(fresh.chenxiStart?.chenxi.mapHand).toEqual(fresh.chenxi.mapHand);
    expect(enterChenxi(fresh)).toBe(fresh);
    expect(
      chenxiStep({ ...fresh, boardTile: 47 }, 2, zero).save.chenxi.mapHand,
    ).toEqual(["swiftshoes", "shield", "swiftshoes"]);
    expect(chenxiStep(fresh, 1, zero).card).toBeNull();
    expect(
      reverseChenxiStep({ ...fresh, boardTile: 1 }, 1).save.chenxi.mapHand,
    ).toEqual(fresh.chenxi.mapHand);
    const shadow = {
      ...fresh,
      chenxi: {
        ...fresh.chenxi,
        shadow: { ...fresh.chenxi.shadow, active: true, tile: 46 },
      },
    };
    expect(
      shadowTurn(shadow, [1, 7], zero)?.save.chenxi.shadow.mapHand,
    ).toEqual(["swiftshoes", "swiftshoes"]);
    const commute = settleCommute(fresh, "S", () => 0.8);
    expect(commute.card?.kind).toBe("map");
    expect(commute.save.chenxi.hand).toEqual(fresh.chenxi.hand);
    expect(commute.save.chenxi.mapHand).toContain(commute.card?.id);
  });
});

describe("移動卡", () => {
  it("每回合可就位一次，收回可再出，舊存檔與就位狀態可讀取", () => {
    const armed = playMapCard(city, { id: "swiftshoes" });
    expect(armed.chenxi.mapCards).toMatchObject({
      usedTurn: city.turn,
      armed: { id: "swiftshoes" },
    });
    expect(armed.chenxi.mapHand).not.toContain("swiftshoes");
    expect(mapCardRestriction(armed, "swiftshoes")).toBe("已有一張卡就位中");
    expect(mapCardRestriction(armed, "shield")).toBe("已有一張卡就位中");
    expect(mapCardRestriction(armed, "mirror")).toBe(
      "防禦卡不能主動使用，被打到時會自動詢問你。",
    );
    expect(importSave(exportSave(armed)).chenxi.mapCards).toEqual(
      armed.chenxi.mapCards,
    );
    expect(recallMapCard(armed).chenxi.mapCards.usedTurn).toBeNull();
    expect(recallMapCard(armed).chenxi.mapHand).toContain("swiftshoes");
    const legacy = JSON.parse(exportSave(city));
    delete legacy.chenxi.mapHand;
    delete legacy.chenxi.mapCards;
    delete legacy.chenxi.shadow.mapHand;
    expect(importSave(JSON.stringify(legacy)).chenxi).toMatchObject({
      mapHand: [],
      mapCards: { usedTurn: null, armed: null, extraRoll: false },
      shadow: { mapHand: [] },
    });
    legacy.chenxi.mapHand = ["shield", "invalid"];
    legacy.chenxi.mapCards = { armed: { id: "invalid" }, extraRoll: true };
    expect(importSave(JSON.stringify(legacy)).chenxi).toMatchObject({
      mapHand: ["shield"],
      mapCards: { armed: null, extraRoll: true },
    });
    expect(SAVE_VERSION).toBe(1);
  });

  it("結局保留手牌並清除暫時狀態，重玩使用開局快照", () => {
    const armed = playMapCard(city, { id: "swiftshoes" });
    const cleared = withOutcome(armed, "cleared");
    expect(cleared.chenxi.mapHand).toEqual(["shield"]);
    expect(cleared.chenxi.mapCards).toMatchObject({
      armed: null,
      usedTurn: null,
      extraRoll: false,
    });
    expect(restartChenxi(cleared).chenxi.mapHand).toEqual([
      "swiftshoes",
      "shield",
    ]);
    expect(
      restartChenxi({ ...cleared, chenxiStart: null }).chenxi.mapHand,
    ).toEqual(["swiftshoes", "shield"]);
  });

  it("順風鞋、雙擲、定心骰與迷途使共用步數流程", () => {
    expect(mapCardSteps(city, 2, "swiftshoes")).toBe(5);
    const lost = { ...city, deity: { id: "lost-envoy", remainingTurns: 1 } };
    expect(mapCardSteps(lost, 2, "swiftshoes")).toBe(4);
    expect(mapCardSteps(lost, 1)).toBe(1);
    const draws = [0, 0.2, 0.4, 0.9];
    expect(mapCardDice("twinroll", () => draws.shift()!)).toEqual([
      [1, 2],
      [3, 6],
    ]);
    const save = {
      ...city,
      chenxi: { ...city.chenxi, mapHand: ["fixeddice"] },
    };
    for (const n of [2, 12])
      expect(playMapCard(save, { id: "fixeddice", steps: n })).not.toBe(save);
    for (const n of [1, 13, 2.5])
      expect(playMapCard(save, { id: "fixeddice", steps: n })).toBe(save);
    expect(fixedDicePreview({ ...city, boardTile: 10 }, 2)).toContain("職業");
    expect(fixedDicePreview({ ...city, boardTile: 10 }, 3)).toContain("岔路");
  });

  it.each([
    [0, 47],
    [1, 0],
    [12, 11],
    [45, 44],
    [48, 12],
    [49, 48],
    [50, 49],
    [51, 50],
    [52, 51],
    [53, 52],
    [54, 53],
    [55, 54],
  ])("倒退從 %i 到 %i，沒有起點效果", (from, to) => {
    const save = { ...city, boardTile: from, cash: 1234 };
    const moved = reverseChenxiStep(save, 2);
    expect(moved).toMatchObject({
      steps: 1,
      card: null,
      reward: 0,
      spouseBonus: 0,
      beastLevelUps: [],
      save: { boardTile: to, cash: 1234, chenxi: save.chenxi },
    });
  });

  it("再來一輪可保存、暗門目標取自棋盤、月票選前方最近的站、歸巢回滿 HP", () => {
    const save = {
      ...city,
      chenxi: {
        ...city.chenxi,
        mapHand: ["extraturn", "backdoor", "metropass", "homing"],
        hp: 1,
      },
    };
    const used = playMapCard(save, { id: "extraturn" });
    expect(used.chenxi.mapCards.armed).toEqual({ id: "extraturn" });
    const pending = {
      ...used,
      chenxi: {
        ...used.chenxi,
        mapCards: { ...used.chenxi.mapCards, armed: null, extraRoll: true },
      },
    };
    expect(importSave(exportSave(pending)).turn).toBe(save.turn);
    expect(importSave(exportSave(pending)).chenxi.mapCards.extraRoll).toBe(
      true,
    );
    expect(finishChenxiTurn(pending).chenxi.mapCards.extraRoll).toBe(false);
    expect(jobDestinations).toEqual([2, 12, 24, 29, 39]);
    expect(playMapCard(save, { id: "backdoor", tile: 11 })).toBe(save);
    expect(
      playMapCard(save, { id: "backdoor", tile: 12 }).chenxi.mapHand,
    ).not.toContain("backdoor");
    expect([
      nearestMetro(8),
      nearestMetro(9),
      nearestMetro(37),
      nearestMetro(50),
    ]).toEqual([9, 37, 9, 9]);
    const homed = playMapCard(save, { id: "homing" });
    expect(mapCardDestination(save, { id: "backdoor", tile: 12 })).toBe(12);
    expect(
      mapCardDestination({ ...save, boardTile: 9 }, { id: "metropass" }),
    ).toBe(37);
    expect(mapCardDestination(save, { id: "homing" })).toBe(0);
    expect(mapCardDestination(save, { id: "fixeddice", steps: 2 })).toBeNull();
    expect(finishChenxiTurn({ ...homed, boardTile: 0 }).chenxi.hp).toBeNull();
  });
});
