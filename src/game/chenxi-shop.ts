import { battleCards, cardIds, type CardId } from "../data/battle-cards";
import {
  beastGear,
  heroGear,
  sellRate,
  shopCards,
  shopDiscount,
  shopItems,
  shopRules,
} from "../data/chenxi-economy";
import { randomInt } from "./deities";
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
  | { kind: "card"; id: CardId };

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
  const pool = cardIds.filter((id) =>
    Object.hasOwn(shopCards.price, battleCards[id].rarity),
  );
  return Array.from(
    { length: Math.min(shopCards.count, pool.length) },
    () => pool.splice(randomInt(0, pool.length - 1, random), 1)[0],
  );
}

export function originalPrice(product: Product) {
  switch (product.kind) {
    case "heal":
      return shopItems[product.id].price;
    case "heroGear":
      return heroGear[product.id].levels[product.level - 1].price;
    case "beastGear":
      return beastGear[product.id].levels[product.level - 1].price;
    case "card": {
      const { rarity } = battleCards[product.id];
      return rarity === "傳說" ? undefined : shopCards.price[rarity];
    }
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
      return save.chenxi.hand.filter((id) => id === product.id).length;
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

export function purchaseRestriction(save: Save, product: Product) {
  const price = buyPrice(save.chenxi.job, product);
  if (!cityEconomy(save) || price === undefined) return "未上架";
  if (
    product.kind === "heal" &&
    !recoveryStock.some(({ id }) => id === product.id)
  )
    return "未上架";
  if (product.kind === "heroGear" && quantity(save, product)) return "已持有";
  return save.cash < price ? "現金不足" : "";
}

export function buyProduct(save: Save, product: Product): Save {
  if (purchaseRestriction(save, product)) return save;
  const price = buyPrice(save.chenxi.job, product)!;
  const updated = { ...save, cash: save.cash - price };
  const economy = save.chenxi.economy;
  const { gear, items } = economy;
  switch (product.kind) {
    case "card":
      return {
        ...updated,
        chenxi: { ...save.chenxi, hand: [...save.chenxi.hand, product.id] },
      };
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
          ...gear,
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
          ...gear,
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
