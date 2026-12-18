import { chenxiBoard } from "./chenxi-board";
import { stockIds } from "./chenxi-stocks";
import { mapCardTuning as tuning } from "./map-card-tuning";
import { directions, walkStep } from "../game/board";
import { progress, toll } from "../game/chenxi";
import { stationValue, stationedBeast } from "../game/chenxi-stations";
import { freezeImmune } from "../game/map-card-state";
import {
  ownedTiles,
  reverseTrapPath,
  type TrapId,
  type TrapPlay,
} from "../game/map-card-traps";
import type { Save } from "../game/saves";

export const stockHoldings = (save: Save, side: "player" | "shadow") =>
  stockIds.reduce((sum, id) => {
    const entry = save.chenxi.stocks.market[id];
    return sum + entry[side] * entry.price;
  }, 0);

function districtAhead(save: Save) {
  let walker = {
    ...save,
    boardTile: reverseTrapPath(save, save.boardTile).at(-1)!,
    previousTile: null,
    nextTile: null,
  } as Save;
  for (let i = 0; i < tuning.shadow.lostDistrictRange; i++) {
    const choices = directions(chenxiBoard, walker);
    if (choices.length !== 1) return false;
    walker = walkStep(chenxiBoard, walker, 1).save;
    if (save.chenxi.districts[walker.boardTile]?.owner === "shadow")
      return true;
  }
  return false;
}

type Rule = {
  id: TrapId;
  when(save: Save): boolean;
  target?(save: Save): TrapPlay["target"];
};

const playerDistricts = (save: Save) =>
  ownedTiles(save.chenxi.districts, "player");
const shadowDistricts = (save: Save) =>
  ownedTiles(save.chenxi.districts, "shadow");
const playerLots = (save: Save) =>
  ownedTiles(save.chenxi.economy.lots, "player").filter((tile) =>
    stationedBeast(save, tile),
  );
const playerHasCards = (save: Save) => save.chenxi.mapHand.length > 0;
const best = <T>(values: readonly T[], score: (value: T) => number) =>
  [...values].sort((a, b) => score(b) - score(a))[0];

export const shouldEquipShadowShield = (save: Save) =>
  tuning.shadow.shieldAtTurnStart &&
  !save.chenxi.shadow.shielded &&
  save.chenxi.shadow.mapHand.includes("shield");

export const shadowTrapRules: readonly Rule[] = [
  // 玩家占有更多街區時才凍結。
  {
    id: "freeze",
    when: (save) =>
      playerDistricts(save).length > shadowDistricts(save).length &&
      !freezeImmune(save, "player"),
  },
  // 玩家有足夠現金才查稅。
  { id: "audit", when: (save) => save.cash >= tuning.shadow.auditCash },
  // 只向尚未達成職級條件的玩家挖角。
  {
    id: "poach",
    when: (save) =>
      progress(save).some(
        ({ label, value, target }) => label === "職級" && value < target,
      ),
  },
  // 有手牌才搶牌。
  { id: "snatch", when: playerHasCards },
  // 倒退後走向影的街區才用迷路。
  { id: "lost", when: districtAhead },
  // 玩家持股市值領先時，打擊玩家持有市值最高的股票。
  {
    id: "bearrumor",
    when: (save) =>
      stockHoldings(save, "player") > stockHoldings(save, "shadow"),
    target: (save) =>
      best(stockIds, (id) => {
        const entry = save.chenxi.stocks.market[id];
        return entry.player * entry.price;
      }),
  },
  // 帶走玩家最值錢的街區靈獸。
  {
    id: "beastaway",
    when: (save) => playerLots(save).length > 0,
    target: (save) =>
      best(playerLots(save), (tile) =>
        stationValue(save.chenxi.economy.lots[tile]),
      ),
  },
  // 燒牌只看玩家是否有牌。
  { id: "burn", when: playerHasCards },
  // 有影的街區才有漲房租的收益。
  { id: "rentup", when: (save) => shadowDistricts(save).length > 0 },
  // 影有街區才封鎖玩家過路費最高的街區。
  {
    id: "closure",
    when: (save) => shadowDistricts(save).length > 0,
    target: (save) =>
      best(playerDistricts(save), (tile) =>
        toll(save, tile, undefined, save.chenxi.shadow.job),
      ),
  },
];
