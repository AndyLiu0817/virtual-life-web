import { ownedBattleCards } from "./battle-deck";
import { mapCards, mapCardIds, type MapCardId } from "../data/map-cards";
import {
  drawGraded,
  shopCardWeights,
  cardDrawWeights,
  gradedPool,
} from "../data/card-grades";
import { grantCard } from "./card-draw";
import {
  battleCards,
  cardIds,
  isCardId,
  type OwnedCardId,
} from "../data/battle-cards";
import {
  beastGear,
  heroGear,
  sellRate,
  battleGachaPrice,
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
import { perkJobs } from "./chenxi-perks";
import type { Save } from "./saves";

type ItemId = keyof typeof shopItems;
export const gachaElements = ["火", "水", "木", "土", "雷"] as const;
type GachaElement = (typeof gachaElements)[number];
type BattleGacha = { kind: "battleGacha"; element: GachaElement };
export type Product =
  | { kind: "heal"; id: ItemId }
  | { kind: "heroGear"; id: HeroGear; level: GearLevel }
  | { kind: "beastGear"; id: BeastGear; level: GearLevel }
  | BattleGacha
  | { kind: "mapCard"; id: MapCardId };

const keys = <T extends object>(object: T) =>
  Object.keys(object) as (keyof T)[];
export const recoveryStock: Extract<Product, { kind: "heal" }>[] = keys(
  shopItems,
)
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

const battlePool = (element: GachaElement) =>
  cardIds.filter((id) => battleCards[id].element === element);
const battleGrade = (id: OwnedCardId) => battleCards[id].grade;

export function drawBattleCardGacha(
  element: GachaElement,
  random = Math.random,
) {
  return drawGraded(battlePool(element), battleGrade, cardDrawWeights, random);
}

export function battleGachaRates(element: GachaElement) {
  const levels = gradedPool(battlePool(element), battleGrade, cardDrawWeights);
  const total = levels.reduce((sum, level) => sum + level.weight, 0);
  return levels.map(({ grade, weight }) => ({ grade, rate: weight / total }));
}

export function drawShopMapCards(random = Math.random): MapCardId[] {
  const gradeOf = (id: MapCardId) => mapCards[id].grade;
  const pool = mapCardIds.filter((id) => gradeOf(id) in shopCardWeights);
  return Array.from({ length: Math.min(shopCards.count, pool.length) }, () => {
    const card = drawGraded(pool, gradeOf, shopCardWeights, random)!;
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
    case "battleGacha":
      return battlePool(product.element).length ? battleGachaPrice : undefined;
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

export function buyPriceFor(save: Save, product: Product) {
  const prices = perkJobs(save)
    .map((job) => buyPrice(job, product))
    .filter((price): price is number => price !== undefined);
  return prices.length
    ? Math.min(...prices)
    : buyPrice(save.chenxi.job, product);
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
    case "battleGacha":
      return ownedBattleCards(save.chenxi).filter(
        (id) => isCardId(id) && battleCards[id].element === product.element,
      ).length;
    case "mapCard":
      return save.chenxi.mapHand.filter((id) => id === product.id).length;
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
  const price = buyPriceFor(save, product);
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

export function buyBattleGacha(
  save: Save,
  product: BattleGacha,
  random = Math.random,
) {
  if (purchaseRestriction(save, product)) return;
  const id = drawBattleCardGacha(product.element, random);
  if (!id) return;
  const updated = {
    ...save,
    cash: save.cash - buyPriceFor(save, product)!,
  };
  return { id, save: grantCard(updated, { kind: "battle", id }) };
}

export function buyProduct(
  save: Save,
  product: Product,
  visit?: ShopVisitTier,
): Save {
  if (product.kind === "battleGacha")
    return buyBattleGacha(save, product)?.save ?? save;
  if (purchaseRestriction(save, product, visit)) return save;

  const price = buyPriceFor(save, product)!;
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
