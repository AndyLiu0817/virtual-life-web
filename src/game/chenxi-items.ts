import { shopItems } from "../data/chenxi-economy";
import { cityEconomy, heroMaxHp } from "./chenxi-gear";
import { changeValue } from "./deities";
import type { Save } from "./saves";

export const battleItemIds = ["lunchbox", "beefnoodle"] as const;
export type BattleItem = (typeof battleItemIds)[number];
export const isBattleItem = (id: string): id is BattleItem =>
  battleItemIds.some((item) => item === id);
export const mapItemIds = [...battleItemIds, "energyDrink"] as const;
export type MapItem = (typeof mapItemIds)[number];

export function itemRestriction(save: Save, id: MapItem) {
  const economy = cityEconomy(save);
  if (!economy?.items[id]) return "持有量不足";
  if (id === "energyDrink")
    return economy.lastDrinkTurn === save.turn ? "這回合已經喝過了" : "";
  return save.chenxi.hp === null || save.chenxi.hp >= heroMaxHp(save)
    ? "已經是滿血"
    : "";
}

export function useMapItem(save: Save, id: MapItem): Save {
  if (itemRestriction(save, id)) return save;
  const economy = save.chenxi.economy;
  const items = { ...economy.items, [id]: economy.items[id] - 1 };
  if (id === "energyDrink") {
    const changed = changeValue(save, "fitness", shopItems[id].fitness).save;
    return {
      ...changed,
      chenxi: {
        ...changed.chenxi,
        economy: { ...economy, items, lastDrinkTurn: save.turn },
      },
    };
  }
  const max = heroMaxHp(save);
  const hp = save.chenxi.hp! + Math.ceil(max * shopItems[id].heal);
  return {
    ...save,
    chenxi: {
      ...save.chenxi,
      hp: hp >= max ? null : hp,
      economy: { ...economy, items },
    },
  };
}
