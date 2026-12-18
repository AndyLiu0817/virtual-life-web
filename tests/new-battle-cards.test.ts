import { describe, expect, it } from "vitest";
import type { CardId } from "../src/data/battle-cards";
import { battleTuning } from "../src/data/battle-tuning";
import { Battle, damage, settleBattle, type Enemy } from "../src/game/battle";
import { bossFixture } from "./boss-fixtures";

const enemy: Enemy = {
  name: "對手",
  hp: 5000,
  level: 1,
  attack: 0,
  defense: 20,
  speed: 0,
};
const fixed = () => 0.5;
function battle(
  ids: CardId[],
  patch: Partial<Enemy> = {},
  hp?: number,
  jobLevel: 1 | 3 = 1,
) {
  const save = bossFixture();
  save.chenxi = {
    ...save.chenxi,
    jobLevel,
    hand: [...ids, ...Array<CardId>(8 - ids.length).fill("wall")],
    beast: null,
    hp: hp ?? null,
  };
  const game = new Battle(save, { ...enemy, ...patch }, fixed);
  game.collection.splice(save.chenxi.hand.length);
  return game;
}
function play(battle: Battle, ...ids: CardId[]) {
  if (!ids.length) ids = ["wall"];
  const indices: number[] = [];
  for (const id of ids) {
    const index = battle.hand.findIndex(
      (card, i) => card.id === id && !card.borrowed && !indices.includes(i),
    );
    expect(index, id).toBeGreaterThanOrEqual(0);
    indices.push(index);
  }
  expect(battle.play({ kind: "cards", indices })).toBe(true);
}

describe("15 張新戰鬥卡", () => {
  it("星火立即攻擊，爆燃三倍攻擊且防禦代價只套一次", () => {
    const game = battle(["spark", "blaze", "blaze"]);
    play(game, "spark");
    expect(game.enemyHp).toBe(
      enemy.hp - damage(game.hero.attack, 1, enemy.defense, fixed),
    );
    const before = game.enemyHp;
    play(game, "blaze");
    expect(game.enemyHp).toBe(
      before - damage(game.hero.attack, 3, enemy.defense, fixed),
    );
    expect(game.currentDefense).toBeCloseTo(game.hero.defense * 0.7);
    play(game, "blaze");
    expect(game.currentDefense).toBeCloseTo(game.hero.defense * 0.7);
  });

  it("灼痕破防三回合，到期後星火恢復原傷害", () => {
    const game = battle(["scorch", "spark", "spark"]);
    play(game, "scorch");
    expect(game.modifiers.get("scorch:break")).toEqual({
      kind: "break",
      amount: 0.3,
      through: 3,
    });
    play(game, "spark");
    expect(game.enemyHp).toBe(
      enemy.hp - damage(game.hero.attack, 1, enemy.defense * 0.7, fixed),
    );
    play(game);
    const before = game.enemyHp;
    play(game, "spark");
    expect(before - game.enemyHp).toBe(
      damage(game.hero.attack, 1, enemy.defense, fixed),
    );
  });

  it("清泉回 15%，滿月潮回 60% 並躲下一擊", () => {
    const game = battle(["spring", "fullmoon"], {}, 10);
    play(game, "spring");
    expect(game.hp).toBe(9 + Math.ceil(game.hero.hp * 0.15));
    const before = game.hp;
    play(game, "fullmoon");
    expect(game.hp).toBe(before + Math.ceil(game.hero.hp * 0.6));
    expect(game.log.at(-1)).toBe("閃避成功");
    play(game);
    expect(game.hp).toBe(before + Math.ceil(game.hero.hp * 0.6) - 1);
  });

  it("潮盾、岩皮與地脈守護相乘，各自不重複加防，地脈守護躲下一擊", () => {
    const game = battle([
      "tideguard",
      "tideguard",
      "rockskin",
      "rockskin",
      "earthward",
      "earthward",
    ]);
    for (const [id, factor] of [
      ["tideguard", 1.5],
      ["rockskin", 1.5 * 1.3],
      ["earthward", 1.5 * 1.3 * 2.5],
    ] as const) {
      play(game, id);
      expect(game.currentDefense).toBeCloseTo(game.hero.defense * factor);
      play(game, id);
      expect(game.currentDefense).toBeCloseTo(game.hero.defense * factor);
    }
    expect(game.log.at(-1)).toBe("閃避成功");
  });

  it("藤纏與麻痺各減速 30% 三回合，麻痺封印一次", () => {
    const game = battle(["vines", "paralyze"]);
    play(game, "vines");
    play(game);
    play(game, "paralyze");
    expect(game.modifiers.get("vines:slow")).toEqual({
      kind: "slow",
      amount: 0.3,
      through: 3,
    });
    expect(game.modifiers.get("paralyze:slow")).toEqual({
      kind: "slow",
      amount: 0.3,
      through: 5,
    });
    expect(game.log.at(-1)).toContain("普通攻擊");
    play(game);
    play(game);
    play(game);
    expect(game.log.at(-1)).toContain("狠招");
  });

  it("疾風步與雷鳴加速當回合先手，雷鳴加速加攻只套一次", () => {
    const game = battle(["galestep", "thunderrush", "thunderrush"], {
      speed: 999,
    });
    play(game, "galestep");
    expect(game.log.slice(0, 2)).toEqual(["疾風步", "閃避成功"]);
    let index = game.log.length;
    play(game, "thunderrush");
    expect(game.log[index]).toBe("雷鳴加速");
    expect(game.currentAttack).toBeCloseTo(game.hero.attack * 1.3);
    play(game, "thunderrush");
    expect(game.currentAttack).toBeCloseTo(game.hero.attack * 1.3);
    index = game.log.length;
    play(game);
    expect(game.log[index]).toContain("對手");
  });

  it("世界樹回 25%，吸血與吸血卡相乘，同卡只增加一次吸血率", () => {
    const game = battle(
      ["drain", "worldtree", "worldtree", "spark"],
      { defense: 0 },
      10,
    );
    play(game, "worldtree");
    const heal = Math.ceil(game.hero.hp * 0.25);
    expect(game.hp).toBe(9 + heal);
    play(game, "worldtree");
    expect(game.hp).toBe(8 + 2 * heal);
    play(game, "drain");
    const before = game.hp;
    play(game, "spark");
    expect(game.hp).toBe(
      before + Math.ceil(game.hero.attack * (1.3 * 1.3 - 1)) - 1,
    );
  });

  it("不屈與既有必殺保命共用同場一次", () => {
    for (const first of ["unyield", "special"] as const) {
      const game = battle(
        ["unyield", "critical", "critical", "critical"],
        { attack: 900 },
        30,
        3,
      );
      const selected: CardId[] = ["critical", "critical", "critical"];
      play(game, ...(first === "unyield" ? (["unyield"] as const) : selected));
      expect(game.hp).toBe(1);
      play(game, ...(first === "unyield" ? selected : (["unyield"] as const)));
      expect(game.outcome).toBe("loss");
      expect(game.log.filter((line) => line.startsWith("保命"))).toHaveLength(
        1,
      );
    }
  });

  it("天雷審判四倍傷害、破防三回合，與弱點看破共用上限", () => {
    const game = battle(["judgment", "scan", "spark"], { defense: 100 });
    play(game, "judgment");
    expect(enemy.hp - game.enemyHp).toBe(
      damage(game.hero.attack, 4, 100, fixed),
    );
    expect(game.modifiers.get("judgment:break")).toEqual({
      kind: "break",
      amount: 0.6,
      through: 3,
    });
    play(game, "scan", "spark");
    const hit = damage(
      game.hero.attack,
      1,
      100 * (1 - battleTuning.maxBreak),
      fixed,
    );
    expect(game.log).toContain(`星火 −${hit}`);
  });

  it("戰鬥掉落地圖卡時寫入地圖手牌", () => {
    const game = battle(["spark"], { hp: 1 });
    play(game, "spark");
    const numbers = [0.99, 0, 0, 0.99];
    const result = settleBattle(game, () => numbers.shift()!);
    expect(result.drops).toEqual([{ kind: "map", id: "beastcharm" }]);
    expect(result.save.chenxi.mapHand.at(-1)).toBe("beastcharm");
    expect(result.save.chenxi.hand).not.toContain("beastcharm");
  });
});
