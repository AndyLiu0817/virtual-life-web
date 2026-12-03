import { describe, expect, it } from "vitest";
import {
  battleCards,
  cardIds,
  drawBattleCard,
  type CardId,
} from "../src/data/battle-cards";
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
  type Enemy,
} from "../src/game/battle";
import {
  changeJob,
  chenxiStep,
  enterChenxi,
  finishChenxiTurn,
} from "../src/game/chenxi";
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
const beast = { species: "shuoxin", level: 1, xp: 0 } as const;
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
) =>
  new Battle(
    withCity({ hand, beast: null, ...patch }),
    { ...target, ...enemy },
    half,
  );
const attack = (battle: Battle) => battle.play({ kind: "attack" });
const special = (battle: Battle) => battle.play({ kind: "special" });
const cards = (battle: Battle, ...indices: number[]) =>
  battle.play({ kind: "cards", indices });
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
        hand: [],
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
  it("分界、等級、區域與排除主力", () => {
    expect(encounter({ ...city, turn: 12 }, () => 0.499)).toMatchObject({
      name: "黑幫手下乙",
      level: 4,
    });
    expect(encounter({ ...city, turn: 12 }, half)).toMatchObject({
      species: "nixin",
      level: 4,
    });
    const sequence =
      (...draws: number[]) =>
      () =>
        draws.shift()!;
    expect(
      encounter({ ...city, turn: 0, boardTile: 26 }, sequence(0.5, 0, 0)),
    ).toMatchObject({ species: "mingzhu", level: 1 });
    expect(
      encounter({ ...city, turn: 8, boardTile: 16 }, sequence(0.5, 0.99, 0.45)),
    ).toMatchObject({ species: "dieyin", level: 5 });
    expect(encounter({ ...city, boardTile: 33 }, half).species).toBe("nixin");
    expect(
      encounter(
        {
          ...withCity({ beast: { ...beast, species: "nixin" } }),
          boardTile: 8,
        },
        half,
      ).species,
    ).not.toBe("nixin");
    expect(beastStats("shuoxin", 10)).toMatchObject({
      name: "炎弧",
      hp: 53,
      attack: 27,
    });
  });

  it("抽卡稀有度分界只包含指定 16 張", () => {
    const drawn = new Set<CardId>();
    for (const [roll, rarity] of [
      [0, "普通"],
      [0.699, "普通"],
      [0.7, "稀有"],
      [0.949, "稀有"],
      [0.95, "傳說"],
    ] as const) {
      for (let i = 0; i < 100; i++) {
        const draw = [roll, i / 100];
        const id = drawBattleCard(() => draw.shift()!);
        expect(battleCards[id].rarity).toBe(rarity);
        drawn.add(id);
      }
    }
    expect(drawn).toEqual(new Set(cardIds));
    expect(drawn.size).toBe(16);
  });
});

describe("戰鬥卡", () => {
  it("力量加倍、狂化、暴擊與鐵壁", () => {
    const power = battleWith(["power", "berserk", "critical", "wall"]);
    cards(power, 0);
    expect(lastDamage(power)).toBe(15);
    cards(power, 0);
    expect(lastDamage(power)).toBe(16);
    cards(power, 0);
    cards(power, 0);
    expect(lastDamage(power)).toBe(12);
    attack(power);
    expect(power.log.at(-2)).toBe("普通攻擊 −90");
    attack(power);
    expect(power.log.at(-2)).toBe("普通攻擊 −58");
  });

  it("急救包、全體回復與吸血", () => {
    const aid = battleWith(["firstaid"], { hp: 20 });
    cards(aid, 0);
    expect(aid.hp).toBe(60);
    const all = battleWith(["allheal", "drain"], { hp: 20 });
    cards(all, 0);
    expect(all.hp).toBe(38);
    cards(all, 0);
    attack(all);
    expect(all.hp).toBe(3);
  });

  it("先手、防守與傷害卡先後結算，連擊與共鳴各自生效", () => {
    const battle = battleWith(
      ["combo", "initiative", "dodge", "resonance"],
      { beast },
      { speed: 100 },
    );
    cards(battle, 0, 1);
    expect(battle.log.slice(0, 4)).toEqual([
      "先手",
      "連擊",
      "連擊 −16",
      "連擊 −16",
    ]);
    expect(battle.log.filter((line) => line.includes("赫閃"))).toHaveLength(1);
    expect(battle.chain).toBe("木");
    cards(battle, 0, 1);
    expect(battle.log.at(-1)).toBe("閃避成功");
    expect(battle.log.filter((line) => line.includes("赫閃"))).toHaveLength(2);
    expect(battle.hand).toEqual([]);
  });

  it("封印、看破與充能，同屬連鎖、異屬不連鎖", () => {
    const battle = battleWith(["seal", "scan", "charge", "wall"]);
    attack(battle);
    attack(battle);
    cards(battle, 0, 1);
    expect(battle.chain).toBe("雷");
    expect(battle.log.at(-1)).toBe("黑幫手下甲・普通攻擊 −15");
    const hp = battle.hp;
    cards(battle, 0, 1);
    expect(battle.chain).toBeUndefined();
    expect(battle.hp).toBe(hp - 9);
    expect(battle.uses).toBe(0);
    expect(battle.log.some((line) => line.startsWith("拚命三郎"))).toBe(true);
  });

  it("換手停用，逃脫必須單獨使用且保留當下 HP", () => {
    const battle = battleWith(["swap", "escape", "wall"]);
    expect(cards(battle, 0)).toBe(false);
    expect(cards(battle, 1, 2)).toBe(false);
    attack(battle);
    cards(battle, 1);
    expect(settleBattle(battle)).toMatchObject({
      save: {
        cash: city.cash,
        chenxi: {
          hp: 95,
          hand: ["swap", "wall"],
          battles: city.chenxi.battles,
        },
      },
      cash: 0,
      xp: 0,
    });
  });
});

describe("必殺技", () => {
  it("42 職與 126 招比對定案表，解析每項效果", () => {
    expect(jobs).toHaveLength(42);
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

  it("使用當前職級、扣 20% 且留 1 HP，正常必殺只能一次", () => {
    for (const level of [1, 2, 3] as const) {
      const battle = battleWith(
        [],
        { job: "保全", jobLevel: level, hp: 2 },
        { attack: 0 },
      );
      expect(battle.special.power).toBe([3, 5, 8][level - 1]);
      expect(special(battle)).toBe(true);
      expect(
        battle.log.some((line) => line.startsWith(battle.special.name)),
      ).toBe(true);
      expect(special(battle)).toBe(false);
      expect(battle.uses).toBe(1);
    }
    const cost = battleWith([], { hp: 2 }, { hp: 5 });
    special(cost);
    expect(cost.hp).toBe(1);
  });

  it("多段分開扣防，必定後手不跳過對方行動", () => {
    const multi = battleWith([], { job: "廚師", jobLevel: 2 });
    special(multi);
    expect(multi.log.filter((line) => /^旋風快刀 −/.test(line))).toEqual([
      "旋風快刀 −166",
      "旋風快刀 −166",
    ]);
    const priority = battleWith([], { job: "時空行者" }, { speed: 999 });
    special(priority);
    expect(priority.log[0]).toContain("時間遲滯");
    expect(priority.log.at(-1)).toContain("黑幫手下甲");
    attack(priority);
    expect(priority.log.at(-2)).toContain("普通攻擊 −");
    attack(priority);
    expect(priority.log.at(-2)).toContain("黑幫手下甲");
  });

  it("保命一次、吸取實際傷害、靈獸追擊兩次", () => {
    const survival = battleWith(["charge"], { jobLevel: 3 }, { attack: 999 });
    special(survival);
    expect(survival.hp).toBe(1);
    cards(survival, 0);
    expect(survival.outcome).toBe("loss");
    expect(survival.log.filter((line) => line.startsWith("保命"))).toHaveLength(
      1,
    );
    const leech = battleWith(["charge"], { job: "創業家", hp: 5 }, { hp: 30 });
    cards(leech, 0);
    expect(leech.hp).toBe(11);
    const assist = battleWith([], { job: "馭獸師", jobLevel: 3, beast });
    special(assist);
    expect(assist.log.filter((line) => line.includes("赫閃"))).toHaveLength(3);
  });

  it("同招重放刷新、疊加破防封頂，回血條件判斷放招前 HP", () => {
    const battle = battleWith(
      ["charge", "scan", "charge"],
      { job: "徵信偵探", jobLevel: 3 },
      { defense: 100, hp: 4000 },
    );
    special(battle);
    cards(battle, 0);
    expect(battle.modifiers.size).toBe(1);
    expect([...battle.modifiers.values()][0].through).toBe(4);
    cards(battle, 0, 1);
    expect(battle.log.at(-2)).toBe("靈能連鎖・雷 −97");
    const healer = battleWith(["charge"], { job: "醫師", hp: 30 }, { hp: 1 });
    cards(healer, 0);
    expect(healer.hp).toBe(74);
  });
});

describe("戰後結算與地圖技", () => {
  it("勝利獎勵、掉卡門檻、經驗連升、弱點上限、自動七成", () => {
    const manual = new Battle(
      { ...withCity({ weaknesses: 3 }), turn: 5 },
      { ...target, hp: 1 },
      half,
    );
    attack(manual);
    expect(settleBattle(manual, () => 0.199)).toMatchObject({
      cash: 1000,
      xp: 12,
      drop: "firstaid",
      save: {
        chenxi: {
          weaknesses: 3,
          battles: { wins: 1, thugWins: 1, styleWins: 1 },
        },
      },
    });
    expect(settleBattle(manual, () => 0.2).drop).toBeUndefined();
    const auto = new Battle(
      { ...city, turn: 5 },
      { ...target, hp: 1, species: "nixin", element: "火", level: 4 },
      half,
    );
    auto.auto();
    expect(settleBattle(auto, zero)).toMatchObject({
      cash: 350,
      xp: 19,
      drop: undefined,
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
    expect(lose("業務")).toMatchObject({ bonus: 1000, save: { cash: 1903 } });
    const photo = battleWith([], { job: "攝影師", beast }, { hp: 1 });
    attack(photo);
    expect(settleBattle(photo).xp).toBe(18);
    expect(battleWith([], { job: "特勤警察", hp: 50 }).hp).toBe(72);
    const psychologist = battleWith([], { job: "心理師" });
    attack(psychologist);
    expect(psychologist.hp).toBe(103);
  });
});
