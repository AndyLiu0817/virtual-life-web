import { basicAttackIds, cardIds } from "../src/data/battle-cards";
import { cardGrades, cardDrawWeights } from "../src/data/card-grades";
import { describe, expect, it } from "vitest";
import { battleCards } from "../src/data/battle-cards";
import { battleTuning, maxHp } from "../src/data/battle-tuning";
import { beastStats, starters } from "../src/data/beasts";
import {
  beastGear,
  gearBoostJob,
  heroGear,
  sellRate,
  shopDiscount,
  shopItems,
} from "../src/data/chenxi-economy";
import { jobByName } from "../src/data/chenxi-jobs";
import {
  Battle,
  damage,
  heroStats,
  intellectBonus,
  settleBattle,
} from "../src/game/battle";
import { enterChenxi } from "../src/game/chenxi";
import {
  beastGearKey,
  equipBeast,
  equipHero,
  heroMaxHp,
} from "../src/game/chenxi-gear";
import {
  itemRestriction,
  useMapItem,
  type BattleItem,
} from "../src/game/chenxi-items";
import {
  availableToSell,
  buyPrice,
  buyProduct,
  drawBattleCardGacha,
  battleGachaRates,
  buyBattleGacha,
  gachaElements,
  gearStock,
  originalPrice,
  purchaseRestriction,
  quantity,
  recoveryStock,
  sellPrice,
  sellProduct,
  type Product,
} from "../src/game/chenxi-shop";
import { createSave, type Save } from "../src/game/saves";

const junior = createSave({
  name: "小晴",
  gender: "girl",
  birthday: { month: 5, day: 13 },
  bloodType: "A",
});
const city = { ...enterChenxi(junior), cash: 100_000 };
city.chenxi.beast = { id: "b1", species: starters[0], level: 5, xp: 0 };
const box = { kind: "heal", id: "lunchbox" } as const;
const weapon = { kind: "heroGear", id: "weapon", level: 1 } as const;
const armor = { kind: "heroGear", id: "armor", level: 1 } as const;
const claw = { kind: "beastGear", id: "claw", level: 1 } as const;
const card = { kind: "battleGacha", element: "火" } as const;

describe("道具店", () => {
  it("五種回復道具價格與啟用狀態", () => {
    for (const id of Object.keys(shopItems) as (keyof typeof shopItems)[]) {
      const item = shopItems[id];
      expect(originalPrice({ kind: "heal", id })).toBe(item.price);
      expect(recoveryStock.some((product) => product.id === id)).toBe(
        !("enabled" in item) || item.enabled,
      );
    }
    expect(recoveryStock).toHaveLength(3);
  });

  it.each(gachaElements)(
    "%s 屬性限定卡池按實際階級正規化，每張皆可抽到",
    (element) => {
      const pool = cardIds.filter((id) => battleCards[id].element === element);
      const grades = cardGrades.filter((grade) =>
        pool.some((id) => battleCards[id].grade === grade),
      );
      const rates = battleGachaRates(element);
      expect(rates.map((level) => level.grade)).toEqual(grades);
      const total = grades.reduce(
        (sum, grade) => sum + cardDrawWeights[grade],
        0,
      );
      let start = 0;
      let previous = 1;
      for (const { grade, rate } of rates) {
        expect(rate).toBe(cardDrawWeights[grade] / total);
        expect(rate).toBeLessThan(previous);
        previous = rate;
        const cards = pool.filter((id) => battleCards[id].grade === grade);
        cards.forEach((id, index) => {
          const rolls = [start + rate / 2, (index + 0.5) / cards.length];
          const drawn = drawBattleCardGacha(element, () => rolls.shift()!);
          expect(drawn).toBe(id);
          expect(basicAttackIds).not.toContain(drawn);
        });
        start += rate;
      }
      expect(start).toBeCloseTo(1);
    },
  );

  it("扭蛋不限次，現金不足不抽卡", () => {
    expect(originalPrice(card)).toBe(2500);
    expect(cardDrawWeights).toEqual({
      D: 36,
      C: 28,
      B: 17,
      A: 9,
      S: 6,
      SS: 3,
      SSS: 1,
    });
    let save: Save = {
      ...city,
      cash: 15750,
      chenxi: { ...city.chenxi, job: "門市" },
    };
    for (let i = 0; i < 7; i++) {
      const purchase = buyBattleGacha(save, card, () => 0)!;
      expect(purchase.save.cash).toBe(save.cash - 2250);
      expect(purchase.save.chenxi.hand).toEqual([
        ...save.chenxi.hand,
        purchase.id,
      ]);
      save = purchase.save;
    }
    expect(
      buyBattleGacha(save, card, () => {
        throw Error("不應抽卡");
      }),
    ).toBeUndefined();
    expect(buyProduct(save, card)).toBe(save);
  });

  it.each(Object.entries(shopDiscount))(
    "%s 的折扣範圍與四捨五入",
    (job, { rate, kind }) => {
      for (const product of [box, weapon, claw, card]) {
        const expected = kind === "all" || kind === product.kind ? rate : 1;
        expect(buyPrice(job, product)).toBe(
          Math.round(originalPrice(product)! * expected),
        );
      }
      expect(buyPrice("助理", card)).toBe(originalPrice(card));
    },
  );

  it("現金邊界、購入數量、禁止重買主角裝備", () => {
    const price = originalPrice(box)!;
    const poor = { ...city, cash: price - 1 };
    expect(buyProduct(poor, box)).toBe(poor);
    const save = buyProduct({ ...city, cash: price }, box);
    expect(save.cash).toBe(0);
    expect(quantity(save, box)).toBe(1);
    const equipped = buyProduct(city, weapon);
    expect(equipped.chenxi.economy.gear.equipped.weapon).toBe(weapon.level);
    expect(buyProduct(equipped, weapon)).toBe(equipped);
    expect(quantity(buyProduct(buyProduct(city, claw), claw), claw)).toBe(2);
  });

  it("賣回原價向下取整，只處理未裝備的庫存", () => {
    expect(sellPrice(1001)).toBe(Math.floor(1001 * sellRate));
    const save = buyProduct(
      { ...city, chenxi: { ...city.chenxi, job: "門市" } },
      weapon,
    );
    expect(sellProduct(save, weapon)).toBe(save);
    const unequipped = equipHero(save, weapon.id, 0);
    expect(sellProduct(unequipped, weapon).cash - unequipped.cash).toBe(
      sellPrice(originalPrice(weapon)!),
    );
    const withClaws = equipBeast(
      buyProduct(buyProduct(city, claw), claw),
      city.chenxi.beast!.id,
      beastGearKey(claw.id, claw.level),
    );
    const oneLeft = sellProduct(withClaws, claw);
    expect(quantity(oneLeft, claw)).toBe(1);
    expect(availableToSell(oneLeft, claw)).toBe(0);
    expect(sellProduct(oneLeft, claw)).toBe(oneLeft);
    expect(
      sellProduct(buyProduct(city, box), box).chenxi.economy.items.lunchbox,
    ).toBe(1);
    const cards = buyProduct(city, card);
    expect(sellProduct(cards, card)).toBe(cards);
  });

  it.each([
    weapon,
    armor,
    claw,
    { kind: "beastGear", id: "plate", level: 1 } as const,
    { kind: "beastGear", id: "bell", level: 1 } as const,
  ])("$id 逐次進店解鎖，出售與重買低階裝備不退鎖", (first) => {
    const second = { ...first, level: 2 } as const;
    const third = { ...first, level: 3 } as const;
    const visit1 = city.chenxi.economy.gear.highestPurchased;
    for (const item of [second, third]) {
      expect(purchaseRestriction(city, item, visit1)).toBe(
        `需先購買 Lv${item.level - 1}`,
      );
      expect(buyProduct(city, item, visit1)).toBe(city);
    }
    const sell = (save: Save, item: typeof first | typeof second) =>
      sellProduct(
        item.kind === "heroGear" ? equipHero(save, item.id, 0) : save,
        item,
      );
    const one = sell(buyProduct(city, first, visit1), first);
    expect(quantity(one, first)).toBe(0);
    expect(purchaseRestriction(one, second, visit1)).toBe("下次進商店開放");
    expect(buyProduct(one, second, visit1)).toBe(one);
    const visit2 = one.chenxi.economy.gear.highestPurchased;
    expect(visit2).toEqual({ ...visit1, [first.id]: 1 });
    const two = sell(buyProduct(one, second, visit2), second);
    expect(quantity(two, second)).toBe(0);
    expect(purchaseRestriction(two, third, visit2)).toBe("下次進商店開放");
    expect(buyProduct(two, third, visit2)).toBe(two);
    const again = buyProduct(two, first, visit2);
    const visit3 = again.chenxi.economy.gear.highestPurchased;
    expect(visit3).toEqual({ ...visit1, [first.id]: 2 });
    expect(quantity(buyProduct(again, third, visit3), third)).toBe(1);
  });

  it.each(
    gearStock.filter(
      (product) => product.kind === "heroGear" || product.kind === "beastGear",
    ),
  )("裝備 $id Lv$level 的價格及加成", (product) => {
    const base = heroStats(city);
    const ally = beastStats(starters[0], 5);
    let ready: Save = city;
    for (const level of [1, 2] as const) {
      if (level >= product.level) break;
      ready = buyProduct(
        ready,
        { ...product, level },
        ready.chenxi.economy.gear.highestPurchased,
      );
    }
    const save = buyProduct(
      ready,
      product,
      ready.chenxi.economy.gear.highestPurchased,
    );
    const hero = product.kind === "heroGear";
    const expectedPrice = (hero ? [3000, 15000, 40000] : [2000, 10000, 25000])[
      product.level - 1
    ];
    expect(originalPrice(product)).toBe(expectedPrice);
    expect(buyPrice(hero ? "廚師" : "造型師", product)).toBe(
      expectedPrice * 0.8,
    );
    expect(sellPrice(originalPrice(product)!)).toBe(expectedPrice / 2);
    if (product.kind === "heroGear") {
      const { price, bonus } = heroGear[product.id].levels[product.level - 1];
      expect(ready.cash - save.cash).toBe(price);
      const equipped = heroStats(save);
      const expected =
        product.id === "weapon"
          ? { attack: Math.round(base.attack * (1 + bonus)) }
          : {
              defense: Math.round(base.defense * (1 + bonus)),
              hp: Math.round(base.hp * (1 + bonus)),
            };
      expect(equipped).toEqual({ ...base, ...expected });
    } else if (product.kind === "beastGear") {
      const { id, level } = product;
      const { stat } = beastGear[id];
      const { price, bonus } = beastGear[id].levels[level - 1];
      expect(ready.cash - save.cash).toBe(price);
      const battle = new Battle(
        equipBeast(save, city.chenxi.beast!.id, beastGearKey(id, level)),
      );
      expect(battle.ally).toEqual({
        ...ally,
        [stat]: Math.round(ally[stat] * (1 + bonus)),
      });
    }
  });

  it("修護技工只提升已穿戴裝備，增加百分點", () => {
    const save = {
      ...city,
      chenxi: { ...city.chenxi, job: "修護技工", hp: 50 },
    };
    const base = heroStats(save);
    const purchased = [weapon, armor, claw].reduce<Save>(
      (s, product) => buyProduct(s, product),
      save,
    );
    const equipped = equipBeast(
      purchased,
      city.chenxi.beast!.id,
      beastGearKey(claw.id, claw.level),
    );
    const boost = gearBoostJob.修護技工;
    expect(heroStats(equipped)).toMatchObject({
      attack: Math.round(
        base.attack * (1 + heroGear.weapon.levels[0].bonus + boost),
      ),
      defense: Math.round(
        base.defense * (1 + heroGear.armor.levels[0].bonus + boost),
      ),
      hp: Math.round(base.hp * (1 + heroGear.armor.levels[0].bonus + boost)),
    });
    const normal = beastStats(starters[0], 5);
    expect(new Battle(purchased).ally).toEqual(normal);
    expect(new Battle(equipped).ally?.attack).toBe(
      Math.round(normal.attack * (1 + beastGear.claw.levels[0].bonus + boost)),
    );
    expect(equipped.chenxi.hp).toBe(50);
    expect(buyProduct(city, armor).chenxi.hp).toBeNull();
  });

  it("非晨曦市或無裝備的主角數值維持原公式", () => {
    function original(save: typeof city) {
      const { attack, defense } = jobByName(save.chenxi.job);
      return {
        attack: Math.round(
          (battleTuning.baseAttack +
            attack * save.chenxi.jobLevel * battleTuning.jobAttack) *
            (1 + intellectBonus(save.stats.intellect)),
        ),
        defense:
          battleTuning.baseDefense +
          defense * save.chenxi.jobLevel * battleTuning.jobDefense,
        hp: maxHp(save.stats.fitness),
        speed:
          battleTuning.baseSpeed +
          Math.floor(save.stats.fitness / battleTuning.fitnessPerSpeed),
      };
    }
    expect(heroStats(city)).toEqual(original(city));
    const nonCity = {
      ...buyProduct(buyProduct(city, weapon), armor),
      stage: "university" as const,
    };
    expect(heroStats(nonCity)).toEqual(original(nonCity));
  });
});

describe("道具使用", () => {
  const heal = (id: BattleItem) => buyProduct(city, { kind: "heal", id });
  it("便當按最大 HP 回復、牛肉麵回滿，滿血停用", () => {
    const max = heroMaxHp(city);
    const lunch = heal("lunchbox");
    expect(itemRestriction(lunch, "lunchbox")).toBe("已經是滿血");
    expect(useMapItem(lunch, "lunchbox")).toBe(lunch);
    const injury = (save: typeof city, hp: number) => ({
      ...save,
      chenxi: { ...save.chenxi, hp },
    });
    expect(useMapItem(injury(lunch, 1), "lunchbox").chenxi.hp).toBe(
      1 + Math.ceil(max * shopItems.lunchbox.heal),
    );
    expect(useMapItem(injury(lunch, max - 1), "lunchbox").chenxi.hp).toBeNull();
    expect(
      useMapItem(injury(heal("beefnoodle"), 1), "beefnoodle").chenxi.hp,
    ).toBeNull();
  });

  it("提神飲料提升體能且每回合只能使用一次", () => {
    const drink: Product = { kind: "heal", id: "energyDrink" };
    const save = buyProduct(buyProduct(city, drink), drink);
    const first = useMapItem(save, "energyDrink");
    expect(first.stats.fitness - city.stats.fitness).toBe(
      shopItems.energyDrink.fitness,
    );
    expect(first.chenxi.economy.items.energyDrink).toBe(
      shopItems.energyDrink.perTurn,
    );
    expect(itemRestriction(first, "energyDrink")).toBe("這回合已經喝過了");
    expect(useMapItem(first, "energyDrink")).toBe(first);
    expect(
      useMapItem({ ...first, turn: first.turn + 1 }, "energyDrink").chenxi
        .economy.items.energyDrink,
    ).toBe(0);
  });

  it("戰鬥便當用掉一次行動，對手行動一次，結算寫回庫存", () => {
    const save = heal("lunchbox");
    const enemy = {
      name: "對手",
      level: 1,
      speed: 100,
      hp: 500,
      attack: 10,
      defense: 10,
    };
    const full = new Battle(save, enemy);
    expect(full.play({ kind: "item", id: "lunchbox" })).toBe(false);
    const battle = new Battle(
      { ...save, chenxi: { ...save.chenxi, hp: 5, hand: ["escape"] } },
      enemy,
      () => 0.5,
    );
    expect(battle.play({ kind: "item", id: "energyDrink" as BattleItem })).toBe(
      false,
    );
    expect(battle.play({ kind: "item", id: "lunchbox" })).toBe(true);
    expect(battle.round).toBe(1);
    expect(battle.hp).toBe(
      5 +
        Math.ceil(battle.hero.hp * shopItems.lunchbox.heal) -
        damage(enemy.attack, 1, battle.hero.defense, () => 0.5),
    );
    expect(battle.enemyHp).toBe(enemy.hp);
    expect(battle.log.filter((line) => line.startsWith("對手"))).toHaveLength(
      1,
    );
    expect(battle.items?.lunchbox).toBe(0);
    battle.play({ kind: "cards", indices: [0] });
    expect(settleBattle(battle).save.chenxi.economy.items.lunchbox).toBe(0);
    expect(save.chenxi.economy.items.lunchbox).toBe(1);
  });
});
