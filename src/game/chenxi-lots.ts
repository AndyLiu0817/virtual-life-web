import { mintBeast, ownedBeasts } from "./beast-party";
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
  return (cityEconomy(save)?.beastHouse ?? []).flatMap((beast) =>
    beast.species !== "xishu" && isBeastId(beast.species)
      ? [
          {
            ...beast,
            species: beast.species,
            info: beasts[beast.species],
          },
        ]
      : [],
  );
}

export function placeBeast(save: Save, tile: number, id: string): Save {
  const economy = cityEconomy(save);
  const beast = economy?.beastHouse.find((beast) => beast.id === id);
  if (
    !economy ||
    !beast ||
    !isBeastId(beast.species) ||
    beast.species === "xishu" ||
    economy.lots[tile] ||
    !chenxiLot.tiles.some((id) => id === tile) ||
    save.cash < chenxiLot.placeCost
  )
    return save;
  return withEconomy(
    { ...save, cash: save.cash - chenxiLot.placeCost },
    {
      ...economy,
      beastHouse: economy.beastHouse.filter((member) => member.id !== id),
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
  const { id, species, level, xp } = lot;
  const lots = { ...economy.lots };
  delete lots[tile];
  return withEconomy(save, {
    ...economy,
    lots,
    beastHouse: [...economy.beastHouse, { id, species, level, xp }],
  });
}

export function payLotToll(save: Save, tile: number, defendedAmount?: number) {
  const lot = cityEconomy(save)?.lots[tile];
  if (!lot || lot.owner === "player") return null;
  const price = defendedAmount ?? lotToll(lot);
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
  const owned = new Set(ownedBeasts(save).map(({ beast }) => beast.species));
  const additions = starters
    .filter((species) => !owned.has(species))
    .map((species) => {
      const minted = mintBeast(
        save,
        species,
        chenxiLot.debugLevel,
        chenxiLot.debugXp,
      );
      save = minted.save;
      return minted.beast;
    });
  return withEconomy(save, {
    ...economy,
    beastHouse: [...economy.beastHouse, ...additions],
  });
}
