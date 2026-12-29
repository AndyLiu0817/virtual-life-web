import { ownedBattleCards } from "./battle-deck";
import { mapCards, mapCardIds, type MapCardId } from "../data/map-cards";
import {
  drawGraded,
  shopCardWeights,
  battleShopCardWeights,
  battleCardPrices,
  type CardGrade,
} from "../data/card-grades";
import { grantCard } from "./card-draw";
import {
  battleCards,
  cardIds,
  isCardId,
  type CardId,
} from "../data/battle-cards";
import {
  beastGear,
  heroGear,
  sellRate,
  shopCards,
  shopDiscount,
  shopItems,
  shopRules,
} from "../data/chenxi-economy";

import {
  beastGearKey,
  cityEconomy,
  freeBeastGear,
  withEconomy,
  type BeastGear,
  type GearLevel,
  type HeroGear,
} from "./chenxi-gear";
import type { Save } from "./saves";

type ItemId = keyof typeof shopItems;
export type Product =
  | { kind: "heal"; id: ItemId }
  | { kind: "heroGear"; id: HeroGear; level: GearLevel }
  | { kind: "beastGear"; id: BeastGear; level: GearLevel }
  | { kind: "card"; id: CardId }
  | { kind: "mapCard"; id: MapCardId };

const keys = <T extends object>(object: T) =>
  Object.keys(object) as (keyof T)[];
export const recoveryStock: Product[] = keys(shopItems)
  .filter((id) => !("enabled" in shopItems[id]) || shopItems[id].enabled)
  .map((id) => ({ kind: "heal", id }));
export const gearStock: Product[] = [
  ...keys(heroGear).flatMap((id) =>
    heroGear[id].levels.map(
      (_, index) =>
        ({ kind: "heroGear", id, level: (index + 1) as GearLevel }) as const,
    ),
  ),
  ...keys(beastGear).flatMap((id) =>
    beastGear[id].levels.map(
      (_, index) =>
        ({ kind: "beastGear", id, level: (index + 1) as GearLevel }) as const,
    ),
  ),
];

export function drawShopCards(random = Math.random): CardId[] {
  return drawShopStock(
    cardIds,
    (id) => battleCards[id].grade,
    random,
    battleShopCardWeights,
  );
}

export function drawShopMapCards(random = Math.random): MapCardId[] {
  return drawShopStock(mapCardIds, (id) => mapCards[id].grade, random);
}

function drawShopStock<T>(
  ids: readonly T[],
  gradeOf: (id: T) => CardGrade,
  random: () => number,
  weights: Partial<Record<CardGrade, number>> = shopCardWeights,
) {
  const pool = ids.filter((id) => weights[gradeOf(id)] !== undefined);
  return Array.from({ length: Math.min(shopCards.count, pool.length) }, () => {
    const card = drawGraded(pool, gradeOf, weights, random)!;
    pool.splice(pool.indexOf(card), 1);
    return card;
  });
}

export function originalPrice(product: Product) {
  switch (product.kind) {
    case "heal":
      return shopItems[product.id].price;
    case "heroGear":
      return heroGear[product.id].levels[product.level - 1].price;
    case "beastGear":
      return beastGear[product.id].levels[product.level - 1].price;
    case "card":
      if (!isCardId(product.id)) return undefined;
      return battleCardPrices[battleCards[product.id].grade];
    case "mapCard":
      return shopCards.mapPrice[mapCards[product.id].grade];
  }
}

export function buyPrice(job: string, product: Product) {
  const discount = shopDiscount[job as keyof typeof shopDiscount];
  const rate =
    discount && (discount.kind === "all" || discount.kind === product.kind)
      ? discount.rate
      : 1;
  const price = originalPrice(product);
  return price === undefined ? undefined : shopRules.buyRounding(price * rate);
}

export const sellPrice = (price: number) =>
  shopRules.sellRounding(price * sellRate);

export function quantity(save: Save, product: Product) {
  const { gear, items } = save.chenxi.economy;
  switch (product.kind) {
    case "heal":
      return items[product.id];
    case "heroGear":
      return Number(gear.hero[product.id].includes(product.level));
    case "beastGear":
      return gear.beastOwned[beastGearKey(product.id, product.level)] ?? 0;
    case "card":
    case "mapCard":
      return (
        product.kind === "card"
          ? ownedBattleCards(save.chenxi)
          : save.chenxi.mapHand
      ).filter((id) => id === product.id).length;
  }
}

export function availableToSell(save: Save, product: Product) {
  const { gear } = save.chenxi.economy;
  if (product.kind === "heroGear")
    return gear.equipped[product.id] === product.level
      ? 0
      : quantity(save, product);
  if (product.kind === "beastGear")
    return freeBeastGear(gear, beastGearKey(product.id, product.level));
  return 0;
}

type ShopVisitTier = Readonly<
  Save["chenxi"]["economy"]["gear"]["highestPurchased"]
>;

export function purchaseRestriction(
  save: Save,
  product: Product,
  visit?: ShopVisitTier,
) {
  const price = buyPrice(save.chenxi.job, product);
  if (!cityEconomy(save) || price === undefined) return "未上架";
  if (
    product.kind === "heal" &&
    !recoveryStock.some(({ id }) => id === product.id)
  )
    return "未上架";
  if (product.kind === "heroGear" && quantity(save, product)) return "已持有";
  if (product.kind === "heroGear" || product.kind === "beastGear") {
    const { id, level } = product;
    if (save.chenxi.economy.gear.highestPurchased[id] < level - 1)
      return `需先購買 Lv${level - 1}`;
    if (level > (visit?.[id] ?? 0) + 1) return "下次進商店開放";
  }
  return save.cash < price ? "現金不足" : "";
}

export function buyProduct(
  save: Save,
  product: Product,
  visit?: ShopVisitTier,
): Save {
  if (purchaseRestriction(save, product, visit)) return save;
  const price = buyPrice(save.chenxi.job, product)!;
  const updated = { ...save, cash: save.cash - price };
  const economy = save.chenxi.economy;
  const { gear, items } = economy;
  const recordPurchase = (id: HeroGear | BeastGear, level: GearLevel) => ({
    ...gear,
    highestPurchased: {
      ...gear.highestPurchased,
      [id]: Math.max(gear.highestPurchased[id], level),
    },
  });
  switch (product.kind) {
    case "card":
      return isCardId(product.id)
        ? grantCard(updated, { kind: "battle", id: product.id })
        : save;
    case "mapCard":
      return grantCard(updated, { kind: "map", id: product.id });
    case "heal":
      return withEconomy(updated, {
        ...economy,
        items: { ...items, [product.id]: items[product.id] + 1 },
      });
    case "heroGear": {
      const { id, level } = product;
      return withEconomy(updated, {
        ...economy,
        gear: {
          ...recordPurchase(id, level),
          hero: { ...gear.hero, [id]: [...gear.hero[id], level] },
          equipped:
            shopRules.autoEquipHigher && level > gear.equipped[id]
              ? { ...gear.equipped, [id]: level }
              : gear.equipped,
        },
      });
    }
    case "beastGear": {
      const key = beastGearKey(product.id, product.level);
      return withEconomy(updated, {
        ...economy,
        gear: {
          ...recordPurchase(product.id, product.level),
          beastOwned: {
            ...gear.beastOwned,
            [key]: (gear.beastOwned[key] ?? 0) + 1,
          },
        },
      });
    }
  }
}

export function sellProduct(save: Save, product: Product): Save {
  const economy = cityEconomy(save);
  if (!economy || availableToSell(save, product) <= 0) return save;
  const { gear } = economy;
  const updated = {
    ...save,
    cash: save.cash + sellPrice(originalPrice(product)!),
  };
  if (product.kind === "heroGear") {
    const { id, level } = product;
    return withEconomy(updated, {
      ...economy,
      gear: {
        ...gear,
        hero: {
          ...gear.hero,
          [id]: gear.hero[id].filter((rank) => rank !== level),
        },
      },
    });
  }
  if (product.kind === "beastGear") {
    const key = beastGearKey(product.id, product.level);
    return withEconomy(updated, {
      ...economy,
      gear: {
        ...gear,
        beastOwned: { ...gear.beastOwned, [key]: gear.beastOwned[key] - 1 },
      },
    });
  }
  return save;
}
