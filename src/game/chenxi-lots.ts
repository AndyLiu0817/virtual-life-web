import { levelUpBeast } from "./beast-growth";
import { beasts, isBeastId, starters } from "../data/beasts";
import { chenxiLot } from "../data/chenxi-economy";
import { payToll } from "./chenxi";
import { cityEconomy, withEconomy } from "./chenxi-gear";
import type { Save } from "./saves";

export type BeastLot = Save["chenxi"]["economy"]["lots"][string];
export const lotValue = ({
  level,
  invested,
}: Pick<BeastLot, "level" | "invested">) =>
  level * chenxiLot.baseValue + invested;
export const lotToll = (lot: BeastLot) =>
  Math.round(lotValue(lot) * chenxiLot.tollRate);
export const lotBuyoutPrice = (lot: BeastLot) =>
  lotValue(lot) * chenxiLot.buyoutMultiplier;

export function placeableBeasts(save: Save) {
  return (cityEconomy(save)?.beastHouse ?? []).flatMap((beast, index) =>
    beast.species !== "xishu" &&
    beast.species !== save.chenxi.beast?.species &&
    isBeastId(beast.species)
      ? [
          {
            ...beast,
            index,
            species: beast.species,
            info: beasts[beast.species],
          },
        ]
      : [],
  );
}

export function placeBeast(save: Save, tile: number, index: number): Save {
  const economy = cityEconomy(save);
  const beast = economy?.beastHouse[index];
  if (
    !economy ||
    !beast ||
    !isBeastId(beast.species) ||
    beast.species === "xishu" ||
    beast.species === save.chenxi.beast?.species ||
    economy.lots[tile] ||
    !chenxiLot.tiles.some((id) => id === tile) ||
    save.cash < chenxiLot.placeCost
  )
    return save;
  return withEconomy(
    { ...save, cash: save.cash - chenxiLot.placeCost },
    {
      ...economy,
      beastHouse: economy.beastHouse.filter((_, i) => index !== i),
      lots: {
        ...economy.lots,
        [tile]: { ...beast, owner: "player", invested: 0 },
      },
    },
  );
}

export function investInLot(save: Save, tile: number): Save {
  return investInLotWithGrowth(save, tile)?.save ?? save;
}

export function investInLotWithGrowth(save: Save, tile: number) {
  const economy = cityEconomy(save);
  const lot = economy?.lots[tile];
  if (
    !economy ||
    lot?.owner !== "player" ||
    lot.level >= chenxiLot.levelCap ||
    save.cash < chenxiLot.investCost
  )
    return null;
  const beastLevelUp = levelUpBeast(lot, chenxiLot.investLevels);
  const updated = {
    ...beastLevelUp.beast,
    invested: lot.invested + chenxiLot.investCost,
  };
  return {
    beastLevelUp,
    save: withEconomy(
      { ...save, cash: save.cash - chenxiLot.investCost },
      {
        ...economy,
        lots: { ...economy.lots, [tile]: updated },
      },
    ),
  };
}

export function recallBeast(save: Save, tile: number): Save {
  const economy = cityEconomy(save);
  const lot = economy?.lots[tile];
  if (!economy || lot?.owner !== "player") return save;
  const { species, level, xp } = lot;
  const lots = { ...economy.lots };
  delete lots[tile];
  return withEconomy(save, {
    ...economy,
    lots,
    beastHouse: [...economy.beastHouse, { species, level, xp }],
  });
}

export function payLotToll(save: Save, tile: number) {
  const lot = cityEconomy(save)?.lots[tile];
  if (!lot || lot.owner === "player") return null;
  const price = lotToll(lot);
  const updated = payToll(save, price);
  const sold =
    Object.keys(save.chenxi.districts).length -
    Object.keys(updated.chenxi.districts).length;
  return {
    save: updated,
    owner: lot.owner,
    price,
    sold,
    debtAdded: updated.chenxi.debt - save.chenxi.debt,
  };
}

export function buyOutLot(save: Save, tile: number, blocked = false) {
  const economy = cityEconomy(save);
  const lot = economy?.lots[tile];
  if (!economy || !lot || lot.owner === "player" || blocked) return null;
  const price = lotBuyoutPrice(lot);
  if (save.cash < price) return null;
  return {
    owner: lot.owner,
    price,
    save: withEconomy(
      { ...save, cash: save.cash - price },
      {
        ...economy,
        lots: { ...economy.lots, [tile]: { ...lot, owner: "player" } },
      },
    ),
  };
}

export function grantDebugBeasts(save: Save): Save {
  const economy = cityEconomy(save);
  if (!economy) return save;
  const owned = new Set([
    save.chenxi.beast?.species,
    ...economy.beastHouse.map(({ species }) => species),
    ...Object.values(economy.lots)
      .filter(({ owner }) => owner === "player")
      .map(({ species }) => species),
  ]);
  const additions = starters
    .filter((species) => !owned.has(species))
    .map((species) => ({
      species,
      level: chenxiLot.debugLevel,
      xp: chenxiLot.debugXp,
    }));
  return withEconomy(save, {
    ...economy,
    beastHouse: [...economy.beastHouse, ...additions],
  });
}
