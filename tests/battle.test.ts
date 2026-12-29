import { roundAnimation } from "../src/battle-animation";
import { shadowEnemy } from "../src/game/chenxi-shadow";
import { starterBattleDeck } from "../src/game/battle-deck";
import { describe, expect, it } from "vitest";
import { cardIds, isBasicAttack, type CardId } from "../src/data/battle-cards";
import { beastStats, type Element } from "../src/data/beasts";
import { jobs } from "../src/data/chenxi-jobs";
import {
  Battle,
  damage,
  encounter,
  gainBeastXp,
  heroStats,
  intellectBonus,
  matchup,
  settleBattle,
  wildBeastLevel,
  wildBeastEnemy,
  type Enemy,
  type BattleAction,
} from "../src/game/battle";
import {
  bestSelection,
  dealHand,
  evaluateSelection,
} from "../src/game/battle-hand";
import {
  changeJob,
  chenxiStep,
  enterChenxi,
  finishChenxiTurn,
} from "../src/game/chenxi";
import { guardianEnemy, rollGuardian } from "../src/game/chenxi-guardians";
import { createSave, importSave, type Save } from "../src/game/saves";
import jobFixture from "./fixtures/battle-a-jobs.json";

const initial = enterChenxi(
  createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
);
const beast = { id: "b1", species: "shuoxin", level: 1, xp: 0 } as const;
const city: Save = {
  ...initial,
  cash: 1003,
  boardTile: 8,
  stats: { fitness: 200, intellect: 100, charm: 999, morality: 999 },
  chenxi: { ...initial.chenxi, beast },
};
const target: Enemy = {
  name: "黑幫手下甲",
  level: 1,
  hp: 1000,
  attack: 20,
  defense: 10,
  speed: 1,
};
const half = () => 0.5;
const zero = () => 0;
const withCity = (patch: Partial<Save["chenxi"]>): Save => ({
  ...city,
  chenxi: { ...city.chenxi, ...patch },
});
const battleWith = (
  hand: CardId[] = [],
  patch: Partial<Save["chenxi"]> = {},
  enemy: Partial<Enemy> = {},
) => {
  const battle = new Battle(
    withCity({ hand, beast: null, ...patch }),
    { ...target, ...enemy },
    half,
  );
  // The effect tests script a short, already depleted collection.
  battle.collection.splice(0, Infinity, ...hand);
  return battle;
};
const cards = (battle: Battle, ...indices: number[]) =>
  battle.play({ kind: "cards", indices });
const fuel: CardId[] = ["critical", "critical", "critical"];
const playIds = (battle: Battle, ...ids: CardId[]) => {
  const indices: number[] = [];
  for (const id of ids) {
    let index = battle.hand.findIndex(
      (card, index) =>
        card.id === id && !card.borrowed && !indices.includes(index),
    );
    if (index < 0)
      index = battle.hand.findIndex(
        (card, index) => card.id === id && !indices.includes(index),
      );
    expect(index, id).toBeGreaterThanOrEqual(0);
    indices.push(index);
  }
  return cards(battle, ...indices);
};
const special = (battle: Battle) => playIds(battle, ...fuel);
const lastDamage = (battle: Battle) =>
  Number(battle.log.at(-1)?.split("−").at(-1));

describe("戰鬥數值與存檔", () => {
  it("四維公式與轉職重算", () => {
    expect([49, 50, 99, 100, 500, 999].map(intellectBonus)).toEqual([
      0, 0.02, 0.02, 0.04, 0.2, 0.2,
    ]);
    expect(heroStats(city)).toEqual({
      hp: 110,
      attack: 21,
      defense: 11,
      speed: 14,
    });
    const security = jobs.find(({ name }) => name === "保全")!;
    const promoted = withCity({ job: "保全", jobLevel: 3 });
    expect(heroStats(promoted)).toEqual({
      hp: 110,
      attack: 62,
      defense: 35,
      speed: 14,
    });
    const qualified = {
      ...city,
      stats: { fitness: 500, intellect: 500, charm: 500, morality: 500 },
    };
    expect(
      heroStats(
        changeJob(
          { ...qualified, chenxi: { ...qualified.chenxi, jobLevel: 3 } },
          security,
        ),
      ).attack,
    ).toBe(36);
  });

  it("一般回合回血與外圈、捷徑回起點", () => {
    const hurt = withCity({ hp: 80 });
    expect(finishChenxiTurn(hurt).chenxi.hp).toBe(91);
    expect(finishChenxiTurn(withCity({ hp: 109 })).chenxi.hp).toBe(110);
    expect(finishChenxiTurn({ ...hurt, boardTile: 0 }).chenxi.hp).toBeNull();
    expect(chenxiStep({ ...hurt, boardTile: 47 }, 2).save.chenxi.hp).toBeNull();
    let next = { ...hurt, boardTile: 55 };
    for (let i = 0; i < 4; i++) next = chenxiStep(next, 4 - i).save;
    expect(next.boardTile).toBe(0);
    expect(next.chenxi.hp).toBeNull();
  });

  it("傷害與五屬循環", () => {
    expect(damage(20, 1.5, 10, half)).toBe(25);
    expect(damage(20, 1.5, 10, zero)).toBe(23);
    expect(damage(2, 1, 100, half)).toBe(1);
    const elements: Element[] = ["水", "火", "木", "土", "雷"];
    for (const [i, element] of elements.entries()) {
      const next = elements[(i + 1) % elements.length];
      expect(matchup(element, next)).toBe(1.5);
      expect(matchup(next, element)).toBe(0.7);
      expect(matchup(undefined, next)).toBe(1);
    }
  });

  it("舊版預設值、無效靈獸與 HP 修正保留紀念卡", () => {
    const cards = ["舊卡", "保留原文"];
    const legacy = { ...initial, cards, chenxi: { introSeen: true } };
    expect(importSave(JSON.stringify(legacy))).toMatchObject({
      cards,
      chenxi: {
        beast: null,
        hp: null,
        hand: starterBattleDeck,
        battles: { wins: 0, losses: 0, thugWins: 0, styleWins: 0 },
        weaknesses: 0,
      },
    });
    expect(
      importSave(
        JSON.stringify({
          ...city,
          cards,
          chenxi: {
            ...city.chenxi,
            beast: { ...beast, species: "unknown" },
            hp: 1000,
          },
        }),
      ),
    ).toMatchObject({ cards, chenxi: { beast: null, hp: 110 } });
  });
});

describe("遭遇與掉落", () => {
  it("分界、等級、區域與可遇到主力同種", () => {
    expect(encounter({ ...city, turn: 12 }, () => 0.499)).toMatchObject({
      name: "黑幫手下乙",
      level: 5,
    });
    expect(encounter({ ...city, turn: 12 }, half)).toMatchObject({
      species: "dieyin",
      level: 5,
    });
    const sequence =
      (...draws: number[]) =>
      () =>
        draws.shift()!;
    expect(
      encounter({ ...city, turn: 0, boardTile: 26 }, sequence(0.5, 0.5, 0, 0)),
    ).toMatchObject({ species: "mingzhu", level: 1 });
    expect(
      encounter(
        { ...city, turn: 8, boardTile: 8 },
        sequence(0.5, 0.5, 0.99, 0.45),
      ),
    ).toMatchObject({ species: "dieyin", level: 5 });
    expect(encounter({ ...city, boardTile: 54 }, half).species).toBe("nixin");
    expect(
      encounter(
        {
          ...withCity({ beast: { ...beast, species: "nixin" } }),
          boardTile: 54,
        },
        half,
      ).species,
    ).toBe("nixin");
    expect(beastStats("shuoxin", 10)).toMatchObject({
      name: "炎弧",
      hp: 53,
      attack: 29,
    });
  });

  it("敵方倍率只套在遭遇與守護靈獸，玩家靈獸維持原值", () => {
    for (const turn of [4, 15, 30, 60]) {
      const level = 1 + Math.floor(turn / 3);
      const save = { ...city, turn, boardTile: 54 };
      const base = beastStats("nixin", level);
      expect(wildBeastLevel(turn, half)).toBe(level);
      expect(
        encounter(
          save,
          (() => {
            const rolls = [0.5, 0, 0];
            return () => rolls.shift() ?? 0;
          })(),
        ),
      ).toMatchObject({
        level,
        hp: Math.round((24 + 5 * level) * 2.99),
        attack: Math.round(Math.round((8 + 2 * level) * 1.2) * 1.84),
      });
      expect(encounter(save, half)).toMatchObject({
        species: "nixin",
        level,
        hp: Math.round(base.hp * 2.99),
        attack: Math.round(base.attack * 1.84),
      });
      const guardian = rollGuardian(save, 1, half)!;
      const guardianBase = beastStats(guardian.species, level);
      expect(guardian).toMatchObject({
        level,
        hp: Math.round(guardianBase.hp * 2.99 * 1.25),
        attack: Math.round(guardianBase.attack * 1.84 * 1.15),
      });
      expect(guardianEnemy(guardian)).toEqual(guardian);
    }
    expect(wildBeastLevel(200, half)).toBe(30);
    expect(new Battle(city, undefined, half).ally).toMatchObject(
      beastStats("shuoxin", 1),
    );
  });
});

describe("戰鬥卡", () => {
  it("最多發 8 張且只發剩餘牌，萬用卡最多一張", () => {
    const collection = [
      "wall",
      "wall",
      "charge",
      "charge",
      "swap",
      "escape",
      "舊卡",
    ];
    const restrictions = { swap: "禁用", escape: "禁用" };
    const hand = dealHand(collection, half, restrictions);
    expect(hand.map(({ id }) => id).sort()).toEqual([
      "charge",
      "escape",
      "swap",
      "wall",
      "wall",
    ]);
    expect(hand.every(({ borrowed }) => !borrowed)).toBe(true);
    expect(dealHand([], zero, restrictions)).toEqual([]);
    expect(dealHand([], () => 0.99, restrictions)).toEqual([]);
    expect(dealHand(cardIds, half)).toHaveLength(8);
    expect(collection).toEqual([
      "wall",
      "wall",
      "charge",
      "charge",
      "swap",
      "escape",
      "舊卡",
    ]);
  });

  it("回合重發，消耗打出的補牌及自有牌，結算只保留有效的自有牌", () => {
    const collection = [...Array<string>(7).fill("wall"), "escape", "舊卡"];
    const battle = new Battle(withCity({ hand: collection }), target, zero);
    const firstHand = battle.hand;
    expect(firstHand).toHaveLength(8);
    const basic = firstHand.findIndex(({ id }) => isBasicAttack(id));
    const spent = firstHand[basic].id;
    const copies = battle.collection.filter((id) => id === spent).length;
    expect(cards(battle, basic)).toBe(true);
    expect(battle.collection.filter((id) => id === spent)).toHaveLength(
      copies - 1,
    );
    expect(battle.hand).toHaveLength(8);
    expect(battle.hand).not.toEqual(firstHand);
    battle.outcome = "escape";
    expect(settleBattle(battle).save.chenxi.hand).toEqual(
      collection.slice(0, -1),
    );
    expect(battle.save.chenxi.hand).toEqual(collection);
  });

  it("驗證同主屬性、雷輔助、萬用卡、逃脫與換手", () => {
    const hand = (
      [
        "power",
        "critical",
        "combo",
        "charge",
        "seal",
        "scan",
        "escape",
        "swap",
      ] as const
    ).map((id) => ({ id, borrowed: false }));
    const select = (...indices: number[]) => evaluateSelection(hand, indices);
    expect(select(0, 1, 3)).toMatchObject({ kind: "chain", element: "火" });
    expect(select(2, 3)).toMatchObject({ kind: "chain", element: "木" });
    expect(select(0, 1, 4)).toMatchObject({ kind: "chain", element: "火" });
    expect(select(4, 5)).toMatchObject({ kind: "effects", element: undefined });
    expect(select(3, 4)).toMatchObject({ kind: "effects", element: undefined });
    expect(select(0, 2)).toMatchObject({ kind: "effects" });
    expect(select(0, 1, 2)).toMatchObject({ kind: "chain" });
    expect(select(3)).toMatchObject({ kind: "wild-alone" });
    for (const indices of [[0, 1, 3, 4], [0, 0], [8], [6, 4], [7]])
      expect(select(...indices)).toMatchObject({ kind: "invalid" });
    expect(select(6)).toMatchObject({ kind: "effects", element: "土" });
  });

  it("自動選牌優先必殺與連鎖，遵守萬用卡上限，排除逃脫和換手", () => {
    const makeHand = (...ids: CardId[]) =>
      ids.map((id) => ({ id, borrowed: false }));
    const hand = makeHand(
      "escape",
      "swap",
      "combo",
      "charge",
      "charge",
      "seal",
      "scan",
      "dodge",
    );
    expect(bestSelection(hand)).toEqual([3, 5, 6]);
    expect(bestSelection(hand, { combo: "停用" })).toEqual([3, 5, 6]);
    expect(evaluateSelection(hand, [2, 3, 4])).toEqual({
      kind: "invalid",
      reason: "萬用卡最多 1 張",
    });
    expect(evaluateSelection(hand, [3, 5, 6])).toMatchObject({
      kind: "special",
      element: "雷",
    });
    expect(
      bestSelection(makeHand("escape", "charge", "combo", "scan", "seal")),
    ).toEqual([1, 3, 4]);
    expect(bestSelection(makeHand("escape", "power", "combo"))).toEqual([2]);
    expect(bestSelection(makeHand("escape", "firstaid"))).toEqual([1]);
    expect(bestSelection(makeHand("escape", "swap", "charge"))).toEqual([]);
    const battle = new Battle(
      withCity({ hand: Array<CardId>(8).fill("escape") }),
      target,
      half,
    );
    expect(battle.hand).toHaveLength(8);
    expect(cards(battle)).toBe(false);
    expect(battle.round).toBe(0);
    expect(isBasicAttack(battle.hand[bestSelection(battle.hand)[0]].id)).toBe(
      true,
    );
  });

  it("力量加倍、狂化、暴擊與鐵壁，同卡不疊加", () => {
    const battle = battleWith([
      "power",
      "power",
      "berserk",
      "berserk",
      "critical",
      "wall",
      "wall",
      "combo",
    ]);
    playIds(battle, "power", "power");
    expect(battle.currentAttack).toBe(42);
    playIds(battle, "berserk");
    playIds(battle, "berserk");
    playIds(battle, "critical");
    playIds(battle, "wall", "wall");
    expect(lastDamage(battle)).toBe(12);
    expect(battle.currentAttack).toBe(63);
    expect(battle.currentDefense).toBeCloseTo(15.4);
    battle.collection.push("power");
    playIds(battle, "power");
    expect(battle.currentAttack).toBe(63);
    playIds(battle, "combo");
    expect(battle.log).toContain("連擊 −58");
  });

  it("急救包、全體回復與吸血", () => {
    const aid = battleWith(["firstaid"], { hp: 20 });
    playIds(aid, "firstaid");
    expect(aid.hp).toBe(60);
    const all = battleWith(["allheal", "drain", "combo"], { hp: 20 });
    playIds(all, "allheal");
    expect(all.hp).toBe(38);
    playIds(all, "drain");
    playIds(all, "combo");
    expect(all.hp).toBe(8);
    const drain = battleWith(
      ["drain", "drain", "combo"],
      { hp: 20 },
      { attack: 0, defense: 0 },
    );
    playIds(drain, "drain");
    playIds(drain, "drain");
    playIds(drain, "combo");
    expect(drain.hp).toBe(31);
  });

  it("先手、防守與傷害卡先後結算，連擊與共鳴各自生效", () => {
    const battle = battleWith(
      ["combo", "initiative", "dodge", "resonance"],
      { beast },
      { speed: 100 },
    );
    playIds(battle, "combo", "initiative");
    expect(battle.log.slice(0, 4)).toEqual([
      "先手",
      "連擊",
      "連擊 −16",
      "連擊 −16",
    ]);
    expect(battle.log.filter((line) => line.includes("赫閃"))).toHaveLength(1);
    expect(battle.chain).toBe("木");
    playIds(battle, "dodge", "resonance");
    expect(battle.log.at(-1)).toBe("閃避成功");
    expect(battle.log.filter((line) => line.includes("赫閃"))).toHaveLength(2);
    expect(battle.collection).toEqual([]);
  });

  it("雷輔助照常結算，雷彼此不連鎖，主屬性連鎖吃相剋且記打得漂亮", () => {
    const battle = battleWith(
      [
        "seal",
        "scan",
        "charge",
        "dodge",
        "wall",
        "wall",
        "firstaid",
        "allheal",
      ],
      {},
      { element: "雷", hp: 79 },
    );
    playIds(battle, "firstaid");
    playIds(battle, "allheal");
    playIds(battle, "seal", "scan");
    expect(battle.chain).toBeUndefined();
    expect(battle.log.at(-1)).toBe("黑幫手下甲・普通攻擊 −15");
    playIds(battle, "charge", "dodge");
    expect(battle.chain).toBe("木");
    expect(battle.log).not.toContain(battle.special.name);
    playIds(battle, "wall", "wall");
    expect(battle.chain).toBe("土");
    expect(battle.log).toContain("靈能連鎖・土 −45・效果絕佳");
    while (!battle.outcome) cards(battle, ...bestSelection(battle.hand));
    expect(settleBattle(battle).save.chenxi.battles.styleWins).toBe(1);
  });

  it("換手停用，逃脫必須單獨使用且保留當下 HP", () => {
    const battle = battleWith(["swap", "escape", "wall"]);
    expect(playIds(battle, "swap")).toBe(false);
    expect(playIds(battle, "escape", "wall")).toBe(false);
    playIds(battle, "wall");
    playIds(battle, "escape");
    expect(settleBattle(battle)).toMatchObject({
      save: {
        cash: city.cash,
        chenxi: {
          hp: 101,
          hand: ["swap"],
          battles: city.chenxi.battles,
        },
      },
      cash: 0,
      xp: 0,
    });
  });
});

describe("必殺技", () => {
  it("43 職與 129 招比對定案表，解析每項效果", () => {
    expect(jobs).toHaveLength(43);
    for (const job of jobs) {
      const [attack, defense, specials] = jobFixture[
        job.name as keyof typeof jobFixture
      ] as [number, number, string[][]];
      expect([job.attack, job.defense]).toEqual([attack, defense]);
      expect(
        job.specials.map(({ name, power, description }) => [
          name,
          power,
          description,
        ]),
      ).toEqual(
        specials.map(([name, power, description]) => [
          name,
          power,
          description,
        ]),
      );
      const labels = {
        heal: "回血",
        guard: "減傷",
        reflect: "反彈",
        weaken: "降攻",
        slow: "降速",
        break: "破防",
        boost: "增攻",
        survive: "保命",
        leech: "吸取",
        assist: "靈獸追擊",
        dodge: "閃避",
        priority: "必定後手",
      };
      for (const move of job.specials) {
        const phrases = move.description
          .split("；")
          .filter((phrase) => !phrase.startsWith("純傷害"));
        expect(move.effects).toHaveLength(phrases.length);
        for (const [i, effect] of move.effects.entries()) {
          const phrase = phrases[i];
          expect(phrase).toContain(labels[effect.kind]);
          if (effect.turns) expect(phrase).toContain(`${effect.turns} 回合`);
          if (effect.amount && effect.kind !== "assist")
            expect(phrase).toContain(`${Math.round(effect.amount * 100)}%`);
        }
      }
    }
  });

  it("三張同屬性使用對應職級，不扣 HP、保留暴擊，也能重放", () => {
    for (const level of [1, 2, 3] as const) {
      const battle = battleWith(
        [...fuel, ...fuel, ...fuel],
        { job: "保全", jobLevel: level, hp: 30 },
        { attack: 0, speed: 0, hp: 4000, element: "木" },
      );
      expect(battle.play({ kind: "special" } as unknown as BattleAction)).toBe(
        false,
      );
      expect(battle.special.power).toBe([3, 5, 8][level - 1]);
      for (let round = 0; round < 3; round++) {
        const fire = battle.hand.flatMap(({ id }, index) =>
          id === "critical" ? [index] : [],
        );
        expect(cards(battle, ...fire.slice(0, 3))).toBe(true);
      }
      const hit = damage(
        battle.hero.attack,
        (battle.special.power * 2) / 3,
        target.defense,
        half,
        1,
        1.5,
      );
      expect(
        battle.log.filter((line) => line === `${battle.special.name} −${hit}`),
      ).toHaveLength(3);
      expect(battle.hp).toBe(27);
      expect(battle.currentAttack).toBe(battle.hero.attack);
      expect(battle.chained).toBe(false);
    }
    const win = battleWith(
      ["power", "berserk", "critical"],
      { hp: 2 },
      { hp: 5 },
    );
    playIds(win, "power", "berserk", "critical");
    expect(win.hp).toBe(2);
    expect(win.hurt).toBe(false);
    expect(win.collection).toEqual([]);
  });

  it.each([
    [55, 8],
    [54, 11],
  ])("一般戰 HP %i 時，天命逆轉套用原倍率的三分之二", (hp, power) => {
    const battle = battleWith(fuel, { job: "預知者", jobLevel: 3, hp });
    special(battle);
    expect(target.hp - battle.enemyHp).toBe(
      damage(battle.hero.attack, (power * 2) / 3, target.defense, half, 1, 1.5),
    );
  });

  it("多段分開扣防，必定後手不跳過對方行動", () => {
    const multi = battleWith(fuel, { job: "廚師", jobLevel: 2 });
    special(multi);
    const hit = damage(
      multi.hero.attack,
      (multi.special.power * 2) / 3 / 2,
      target.defense,
      half,
    );
    const criticalHit = damage(
      multi.hero.attack,
      (multi.special.power * 2) / 3 / 2,
      target.defense,
      half,
      1,
      1.5,
    );
    expect(multi.log.filter((line) => /^旋風快刀 −/.test(line))).toEqual([
      `旋風快刀 −${criticalHit}`,
      `旋風快刀 −${hit}`,
    ]);
    const priority = battleWith(
      [...fuel, "combo", "combo"],
      { job: "時空行者" },
      { speed: 999 },
    );
    special(priority);
    expect(priority.log.find((line) => line.includes(" −"))).toContain(
      "時間遲滯",
    );
    expect(priority.log.at(-1)).toContain("黑幫手下甲");
    playIds(priority, "combo");
    expect(priority.log.at(-3)).toContain("連擊 −");
    const start = priority.log.length;
    playIds(priority, "combo");
    expect(priority.log[start]).toContain("黑幫手下甲");
  });

  it("保命一次、吸取實際傷害、靈獸追擊兩次", () => {
    const survival = battleWith(
      [...fuel, ...fuel],
      { jobLevel: 3 },
      { attack: 999 },
    );
    special(survival);
    expect(survival.hp).toBe(1);
    special(survival);
    expect(survival.outcome).toBe("loss");
    expect(survival.log.filter((line) => line.startsWith("保命"))).toHaveLength(
      1,
    );
    const leech = battleWith(fuel, { job: "創業家", hp: 5 }, { hp: 30 });
    special(leech);
    expect(leech.hp).toBe(11);
    const assist = battleWith(fuel, { job: "馭獸師", jobLevel: 3, beast });
    special(assist);
    expect(assist.log.filter((line) => line.includes("赫閃"))).toHaveLength(3);
  });

  it("同招重放刷新、疊加破防封頂，回血條件判斷放招前 HP", () => {
    const battle = battleWith(
      [...fuel, "scan", "scan", ...fuel, "wall", "wall"],
      { job: "徵信偵探", jobLevel: 3 },
      { defense: 100, hp: 4000 },
    );
    special(battle);
    special(battle);
    expect(battle.modifiers.size).toBe(1);
    expect([...battle.modifiers.values()][0].through).toBe(4);
    playIds(battle, "wall", "wall", "scan");
    expect(battle.log.at(-2)).toBe("靈能連鎖・土 −97");
    expect(battle.modifiers.get("scan:break")?.through).toBe(5);
    playIds(battle, "scan");
    expect(battle.modifiers.size).toBe(2);
    expect(battle.modifiers.get("scan:break")?.through).toBe(6);
    const healer = battleWith(fuel, { job: "醫師", hp: 30 }, { hp: 1 });
    special(healer);
    expect(healer.hp).toBe(74);
  });
});

describe("戰後結算與地圖技", () => {
  it("勝利獎勵、掉卡門檻、經驗連升、弱點上限、自動七成", () => {
    const manual = new Battle(
      { ...withCity({ weaknesses: 3, hand: ["combo"] }), turn: 5 },
      { ...target, hp: 1 },
      half,
    );
    playIds(manual, "combo");
    expect(settleBattle(manual, () => 0.199)).toMatchObject({
      cash: 3000,
      xp: 12,
      drops: [{ kind: "battle", id: "initiative" }],
      save: {
        chenxi: {
          weaknesses: 3,
          battles: { wins: 1, thugWins: 1, styleWins: 1 },
        },
      },
    });
    expect(settleBattle(manual, () => 0.2).drops).toEqual([]);
    const auto = new Battle(
      { ...city, turn: 5 },
      { ...target, hp: 1, species: "nixin", element: "火", level: 4 },
      half,
    );
    auto.auto();
    expect(settleBattle(auto, zero)).toMatchObject({
      cash: 1050,
      xp: 19,
      drops: [],
      save: { chenxi: { battles: { styleWins: 0 } } },
    });
    expect(gainBeastXp(beast, 125)).toEqual({ ...beast, level: 4, xp: 5 });
    expect(gainBeastXp(beast, 100000)).toEqual({ ...beast, level: 30, xp: 0 });
  });

  it("敗戰懲罰、社工、業務、攝影師、特勤警察與心理師", () => {
    const lose = (job: string, cash = city.cash) => {
      const battle = new Battle(
        { ...withCity({ job, jobLevel: 2, hp: 1 }), cash },
        { ...target, speed: 99 },
        half,
      );
      battle.auto();
      return settleBattle(battle);
    };
    expect(lose("社會新鮮人")).toMatchObject({
      penalty: 100,
      save: { cash: 903, chenxi: { hp: 33, battles: { losses: 1 } } },
    });
    expect(lose("社會新鮮人", 0).save.cash).toBe(0);
    expect(lose("社工").penalty).toBe(0);
    expect(lose("業務")).toMatchObject({ bonus: 3000, save: { cash: 3903 } });
    const photo = battleWith(["combo"], { job: "攝影師", beast }, { hp: 1 });
    playIds(photo, "combo");
    expect(settleBattle(photo).xp).toBe(18);
    expect(battleWith([], { job: "特勤警察", hp: 50 }).hp).toBe(72);
    const psychologist = battleWith(["combo"], { job: "心理師" });
    playIds(psychologist, "combo");
    expect(psychologist.hp).toBe(103);
  });
});

function heroSteps(battle: Battle) {
  return roundAnimation(
    battle.log,
    (i) => battle.healthLog.get(i),
    battle.enemy.name,
    battle.ally ? `${battle.ally.name}・${battle.ally.skill.name}` : undefined,
    (i) => battle.cardElements.get(i),
  ).flatMap((step) => ("actor" in step && step.actor === "hero" ? [step] : []));
}

describe("逐張出招", () => {
  it.each([
    { ids: ["basic_fire", "basic_fire"], elements: ["火", "火"] },
    {
      ids: ["basic_fire", "basic_water", "basic_earth"],
      elements: ["火", "水", "土"],
    },
    {
      ids: ["basic_fire", "basic_fire", "basic_thunder"],
      elements: ["火", "火", "雷"],
    },
  ] as const)("同名牌依序起手和扣血 $elements", ({ ids, elements }) => {
    const battle = battleWith([...ids]);
    expect(playIds(battle, ...ids)).toBe(true);
    const steps = heroSteps(battle);
    expect(steps.map((s) => s.element)).toEqual(elements);
    let hp = target.hp;
    for (const step of steps) {
      expect(step.move).toBe("一般攻擊");
      expect(step.hits).toHaveLength(1);
      hp -= damage(battle.hero.attack, 0.5, target.defense, half);
      expect(step.hits[0].health?.enemyHp).toBe(hp);
    }
    expect(battle.enemyHp).toBe(hp);
  });

  it("兩張連擊各自起手，單張多段與多段必殺共用起手", () => {
    const combo = battleWith(["combo", "combo"]);
    playIds(combo, "combo", "combo");
    expect(heroSteps(combo).map((step) => step.hits.length)).toEqual([2, 2]);
    const multi = battleWith(fuel, { job: "廚師", jobLevel: 2 });
    special(multi);
    expect(heroSteps(multi).map((step) => step.hits.length)).toEqual([2]);
  });

  it.each([1, 2])("第 %i 張擊倒後不再出招", (count) => {
    const ids: CardId[] = ["basic_fire", "basic_fire", "basic_water"];
    const battle = battleWith(ids, {}, { hp: count, defense: 999 });
    playIds(battle, ...ids);
    expect(battle.outcome).toBe("win");
    expect(heroSteps(battle)).toHaveLength(count);
    expect(battle.log.filter((line) => line === "一般攻擊")).toHaveLength(
      count,
    );
    expect(battle.healthLog.size).toBe(count);
  });
});

describe("五屬性必殺保留卡牌效果", () => {
  function cast(ids: CardId[], speed = 0) {
    const battle = battleWith(
      ids,
      { job: "保全", jobLevel: 1, hp: 10 },
      { speed, hp: 5000, attack: 1 },
    );
    expect(playIds(battle, ...ids)).toBe(true);
    expect(heroSteps(battle).map((step) => step.move)).toEqual([
      battle.special.name,
    ]);
    return battle;
  }
  it("火的增攻、暴擊與爆燃代價生效，不加打爆燃", () => {
    const b = cast(["power", "critical", "blaze"]);
    expect(b.currentAttack).toBe(b.hero.attack * 2);
    expect(b.currentDefense).toBeCloseTo(b.hero.defense * 0.7);
    expect(b.enemyHp).toBe(
      5000 - damage(b.hero.attack, (b.special.power * 2) / 3, 10, half, 1, 3),
    );
  });
  it("水的回血、潮盾與閃避生效", () => {
    const b = cast(["spring", "tideguard", "fullmoon"]);
    expect(b.hp).toBe(
      10 + Math.ceil(b.hero.hp * 0.15) + Math.ceil(b.hero.hp * 0.6),
    );
    expect(b.currentDefense).toBeCloseTo(b.hero.defense * 1.5);
    expect(b.log.at(-1)).toBe("閃避成功");
  });
  it.each(["initiative", "galestep"] as const)(
    "木的 %s 搶先、減速，連擊不另出招",
    (id) => {
      const b = cast([id, "vines", "combo"], 999);
      expect(b.log[0]).toBe(id === "initiative" ? "先手" : "疾風步");
      expect(b.modifiers.get("vines:slow")?.amount).toBe(0.3);
      if (id === "galestep") expect(b.log.at(-1)).toBe("閃避成功");
    },
  );
  it("土的三種防禦效果疊加", () => {
    const b = cast(["rockskin", "earthward", "wall"]);
    expect(b.currentDefense).toBeCloseTo(b.hero.defense * 1.3 * 2.5 * 2);
    expect(b.log.at(-1)).toBe("閃避成功");
  });
  it("雷的先攻、增攻、減速與審判破防套用至當次必殺", () => {
    const b = cast(["thunderrush", "paralyze", "judgment"], 999);
    expect(b.log[0]).toBe("雷鳴加速");
    expect(b.modifiers.get("paralyze:slow")?.amount).toBe(0.3);
    expect(b.enemyHp).toBe(
      5000 - damage(b.hero.attack, (b.special.power * 2) / 3, 4, half, 1, 1.3),
    );
  });
});

describe("影的雙目標對決", () => {
  it("靈獸護駕，倒下後由影親自還擊，擊敗影才獲勝", () => {
    const enemy = shadowEnemy(city);
    const battle = battleWith([], {}, { ...enemy, speed: 1 });
    expect(battle.enemyHp).toBe(enemy.hp);
    expect(battle.enemyMaxHp).toBe(enemy.hp);
    expect(battle.ownerHp).toBe(enemy.owner!.hp);
    expect(battle.ownerMaxHp).toBeGreaterThan(0);
    battle.enemyHp = 1;
    cards(battle);
    expect(battle.outcome).toBeUndefined();
    expect(battle.enemyHp).toBe(0);
    expect(battle.ownerHp).toBe(battle.ownerMaxHp);
    expect(battle.log).toContain("影的靈獸倒下了！接下來直面影本人！");
    expect(battle.log.at(-1)).toMatch(/^影・普通攻擊 −/);
    expect(battle.hp).toBe(
      battle.hero.hp -
        damage(enemy.owner!.attack, 1, battle.hero.defense, half),
    );
    battle.ownerHp = 1;
    cards(battle);
    expect(battle.ownerHp).toBe(0);
    expect(battle.outcome).toBe("win");
  });

  it("逐張攻擊在靈獸倒下後繼續命中影", () => {
    const enemy = shadowEnemy(city);
    const battle = battleWith(
      ["basic_fire", "basic_water"],
      {},
      { ...enemy, hp: 1, speed: 1, owner: { ...enemy.owner!, hp: 100 } },
    );
    playIds(battle, "basic_fire", "basic_water");
    expect(battle.enemyHp).toBe(0);
    expect(battle.log).toContain("影的靈獸倒下了！接下來直面影本人！");
    expect(battle.ownerHp).toBe(
      100 - damage(battle.hero.attack, 0.5, enemy.owner!.defense, half),
    );
    expect(battle.outcome).toBeUndefined();
  });

  it("連擊第一段擊倒靈獸，第二段立即命中影，分段記錄血量", () => {
    const enemy = shadowEnemy(city);
    const battle = battleWith(
      ["combo"],
      {},
      { ...enemy, hp: 1, speed: 1, owner: { ...enemy.owner!, hp: 100 } },
    );
    playIds(battle, "combo");
    const hits = battle.log.flatMap((line, i) =>
      line.startsWith("連擊 −") ? [battle.healthLog.get(i)] : [],
    );
    expect(hits).toHaveLength(2);
    expect(hits[0]).toMatchObject({ enemyHp: 0, ownerHp: 100 });
    expect(hits[1]).toMatchObject({
      enemyHp: 0,
      ownerHp: 100 - damage(battle.hero.attack, 1, enemy.owner!.defense, half),
    });
    expect(battle.outcome).toBeUndefined();
  });

  it("靈獸先攻被反彈擊倒，玩家當回合直接攻擊影", () => {
    const battle = battleWith(
      [],
      {},
      { ...shadowEnemy(city), hp: 1, speed: 100 },
    );
    battle.modifiers.set("反彈", { kind: "reflect", amount: 1, through: 1 });
    cards(battle);
    const reflected = battle.log.indexOf("反彈 −1");
    expect(battle.healthLog.get(reflected)).toMatchObject({
      enemyHp: 0,
      ownerHp: battle.ownerMaxHp,
    });
    expect(battle.ownerHp).toBeLessThan(battle.ownerMaxHp!);
    expect(battle.outcome).toBeUndefined();
  });

  it("自動戰鬥完整記錄靈獸與影的血量直到勝利", () => {
    const battle = new Battle(city, shadowEnemy(city), half);
    battle.auto();
    expect(battle.outcome).toBe("win");
    const history = [...battle.healthLog.values()];
    expect(history).toContainEqual(
      expect.objectContaining({ enemyHp: 0, ownerHp: battle.ownerMaxHp }),
    );
    expect(history.at(-1)).toMatchObject({ enemyHp: 0, ownerHp: 0 });
  });

  it.each([target, wildBeastEnemy("shanleng", 1)])(
    "$name 保持單血條勝利條件",
    (enemy) => {
      const battle = battleWith([], {}, { ...enemy, hp: 1, speed: 1 });
      cards(battle);
      expect(battle.outcome).toBe("win");
      expect(battle.ownerHp).toBeUndefined();
      expect([...battle.healthLog.values()]).toEqual([
        { hp: battle.hero.hp, enemyHp: 0 },
      ]);
    },
  );
});
