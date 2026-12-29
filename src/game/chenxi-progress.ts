import { districtTileIds, districts } from "../data/chenxi-board";
import { questTuning } from "../data/chenxi-quests";
import { stockIds } from "../data/chenxi-stocks";
import { stationValue } from "./chenxi-stations";
import type { Save } from "./saves";

const ownedDistricts = (save: Save) =>
  districtTileIds.filter((id) => save.chenxi.districts[id]?.owner === "player")
    .length;

export type ClearCondition = {
  id: string;
  label: string;
  value: number;
  target: number;
  kind: "count" | "rival";
};

export type ClearConditionDef = {
  id: string;
  label: string;
  kind: "count" | "rival";
  target?: number;
  read: (save: Save) => number;
  rival?: (save: Save) => number;
};

export function boardAssets(save: Save, side: "player" | "shadow") {
  const cash = side === "player" ? save.cash : save.chenxi.shadow.cash;
  const invested = Object.values(save.chenxi.districts)
    .filter(({ owner }) => owner === side)
    .reduce((sum, { invested }) => sum + invested, 0);
  const lots = Object.values(save.chenxi.economy.lots)
    .filter(({ owner }) => owner === side)
    .reduce((sum, lot) => sum + stationValue(lot) + lot.invested, 0);
  const signboards = Object.values(save.chenxi.economy.signboards ?? {})
    .filter(({ owner }) => owner === side)
    .reduce((sum, { invested }) => sum + invested, 0);
  const stocks = stockIds.reduce((sum, id) => {
    const market = save.chenxi.stocks.market[id];
    return sum + market[side] * market.price;
  }, 0);
  return cash + invested + lots + signboards + stocks;
}

export const chenxiClearConditions: readonly ClearConditionDef[] = [
  {
    id: "jobLevel",
    label: "職級",
    kind: "count",
    target: 2,
    read: (save) =>
      Math.max(
        save.chenxi.jobLevel,
        ...Object.values(save.chenxi.history).map((level) => level ?? 0),
      ),
  },
  {
    id: "districts",
    label: "街區",
    kind: "count",
    target: 3,
    read: ownedDistricts,
  },
  {
    id: "clues",
    label: "父親線索",
    kind: "count",
    target: 3,
    read: (save) => save.chenxi.clues,
  },
  {
    id: "assets",
    label: "總資產",
    kind: "rival",
    read: (save) => boardAssets(save, "player"),
    rival: (save) => boardAssets(save, "shadow"),
  },
  {
    id: "quests",
    label: "委託",
    kind: "count",
    target: questTuning.clearQuestTarget,
    read: (save) => save.chenxi.quests.completed.length,
  },
];

export function progress(save: Save): ClearCondition[] {
  return chenxiClearConditions.map((condition) => {
    const value = condition.read(save);
    const rival = condition.rival?.(save) ?? 0;
    const target =
      condition.kind === "rival" ? rival + 1 : (condition.target ?? 0);
    return {
      id: condition.id,
      label: condition.label,
      value,
      target,
      kind: condition.kind,
    };
  });
}

export function progressMet(save: Save) {
  return progress(save).every(({ value, target }) => value >= target);
}

const money = (amount: number) => amount.toLocaleString("zh-TW");

export function progressLabel(condition: ClearCondition, save?: Save) {
  if (condition.kind === "rival") {
    const rival = save ? boardAssets(save, "shadow") : condition.target - 1;
    return `資產 ${money(condition.value)}／影 ${money(rival)}`;
  }
  return `${condition.label} ${condition.value}／${condition.target}`;
}

export function progressGap(condition: ClearCondition) {
  if (condition.value >= condition.target) return `${condition.label}已達成`;
  if (condition.kind === "rival") return `${condition.label}尚未超過影`;
  return `${condition.label}還差 ${condition.target - condition.value}`;
}

export function occupyCount(save: Save, districtName: string) {
  const district = districts.find(({ name }) => name === districtName);
  if (!district) return 0;
  return district.tiles.filter(
    (tile) => save.chenxi.districts[tile]?.owner === "player",
  ).length;
}
