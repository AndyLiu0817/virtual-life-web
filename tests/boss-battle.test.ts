import { expect, it } from "vitest";
import { cardIds, isBasicAttack, type CardId } from "../src/data/battle-cards";
import {
  beasts,
  beastRank,
  beastStats,
  isPlayerBeast,
  type Element,
} from "../src/data/beasts";
import {
  beastSkillEffectRules,
  skillEffectApplies,
} from "../src/data/beast-skill-effect-rules";
import { bossTuning } from "../src/data/boss-tuning";
import { hunter } from "../src/data/boss-hunter";
import { damage, matchup } from "../src/game/battle";
import {
  BossBattle,
  bondBonus,
  bossDamageBonus,
} from "../src/game/boss-battle";
import { saveBossBattle, withBoss } from "../src/game/boss-flow";
import { levelUpBeast } from "../src/game/beast-growth";
import { exportSave, importSave } from "../src/game/saves";
import { bossFixture, qualifiedBossFixture } from "./boss-fixtures";

function setup(
  ids: CardId[] = [],
  level = 8,
  species: Parameters<typeof bossFixture>[1] = "qinglv",
  weakness = 0,
) {
  const save = bossFixture(level, species);
  save.chenxi.hand = ids;
  save.chenxi.weaknesses = weakness;
  const battle = new BossBattle(save, () => 0.5, 42);
  // Effect fixtures begin with a short late-battle collection.
  battle.collection.splice(
    ids.length,
    Infinity,
    ...(ids.length ? [] : ["wall"]),
  );
  return battle;
}

const use = (battle: BossBattle, ...ids: CardId[]) =>
  battle.submitCards(
    ids.map((id) =>
      battle.hand.findIndex(({ id: candidate }) => id === candidate),
    ),
  );

it("普通與屬性行動看速度，速度相同及先手卡優先", () => {
  const slower = setup([], 1, "zhiyuan");
  slower.submitCards([]);
  slower.act("basic");
  expect(slower.log[0]).toMatch(/^裂稜/);
  const priority = setup(["initiative"], 1, "zhiyuan");
  use(priority, "initiative");
  priority.act("basic");
  expect(priority.log.slice(1).map((line) => line.split(" ")[0])).toEqual([
    "圓碰",
    "裂稜・裂衝",
  ]);
  const tied = setup([], 2, "shuoxin");
  tied.ally.speed = hunter.lieleng.speed;
  tied.submitCards([]);
  tied.act("basic");
  expect(tied.log[0]).toMatch(/^芯光一擊/);
});

it("魔王攻擊倍率只套在敵方招式", () => {
  const battle = setup([], 8, "zhiyuan");
  battle.submitCards([]);
  battle.act("basic");
  const expected = damage(
    hunter.lieleng.attack * 1.8,
    hunter.lieleng.basic.powers[0],
    battle.ally.defense,
    () => 0.5,
  );
  expect(battle.log).toContain(`裂稜・裂衝 −${expected}`);
  expect(battle.ally.attack).toBe(beastStats("zhiyuan", 8).attack);
});

it("傷害沿用相剋與 ±10% 浮動，傳說中性", () => {
  expect(damage(40, 1, 0, () => 0)).toBe(36);
  expect(damage(40, 1, 0, () => 1)).toBe(44);
  expect(matchup("木", "土")).toBe(1.5);
  expect(matchup("雷", "土")).toBe(0.7);
  for (const key of ["火", "水", "木", "雷", "土", "傳說"] as const) {
    expect(matchup(key, "傳說")).toBe(1);
    expect(matchup("傳說", key)).toBe(1);
  }
});

it.each([
  [1, 8],
  [0.4, 11],
])("魔王戰血量比例 %f 時，天命逆轉套用原倍率的三分之二", (health, power) => {
  const save = bossFixture();
  save.chenxi.job = "預知者";
  save.chenxi.jobLevel = 3;
  save.chenxi.hand = ["power", "berserk", "critical"];
  const battle = new BossBattle(save, () => 0.5, 42);
  battle.collection.splice(save.chenxi.hand.length);
  battle.state.hp.ours = Math.floor(battle.ally.hp * health);
  battle.state.hp.enemy.lieleng = 1000;
  expect(use(battle, "power", "berserk", "critical")).toBe(true);
  expect(1000 - battle.state.hp.enemy.lieleng).toBe(
    damage(
      battle.ally.attack,
      (power * 2) / 3,
      hunter.lieleng.defense,
      () => 0.5,
      1,
      (1 + bossDamageBonus(save)) * 2 * 1.5 * 1.5,
    ),
  );
});

it("血條只顯示合計，手下恰好一半，必殺不溢出", () => {
  const battle = setup(
    ["power", "berserk", "critical", "firstaid", "allheal", "drain"],
    30,
  );
  // 確保兩次必殺都能造成超過手下剩餘 HP 的傷害。
  battle.ally.attack = 100;
  const max = battle.enemyHp;
  expect(hunter.lieleng.hp + hunter.zhangmu.hp).toBe(hunter.body.hp);
  expect(battle.enemyMax).toEqual({ lieleng: 84, zhangmu: 110, body: 194 });
  expect(max).toBe(388);
  expect(max).toBe(2 * battle.enemyMax.body);
  use(battle, "power", "berserk", "critical");
  expect(battle.active).toBe("zhangmu");
  expect(battle.state.hp.enemy.zhangmu).toBe(battle.enemyMax.zhangmu);
  use(battle, "firstaid", "allheal", "drain");
  expect(battle.active).toBe("body");
  expect(battle.enemyHp).toBe(max / 2);
  expect(battle.state.hp.enemy.body).toBe(battle.enemyMax.body);
  expect(battle.log.filter((line) => line.startsWith("拚命三郎"))).toHaveLength(
    2,
  );
  expect(battle.log.some((line) => line.startsWith("靈能連鎖"))).toBe(false);
  battle.state.hp.enemy.body = 1;
  battle.submitCards([]);
  battle.act("basic");
  expect(battle.outcome).toBe("win");
});

it("主力倒下就戰敗，靈獸之家與主角的 HP 不影響戰鬥", () => {
  const battle = setup([], 1, "zhiyuan");
  battle.state.hp.ours = 1;
  battle.submitCards([]);
  battle.act("basic");
  expect(battle.outcome).toBe("loss");
  expect(battle.log).toHaveLength(1);
  expect(battle.save.chenxi.hp).toBeNull();
});

it("屬性技冷卻一回，靈能共鳴不改冷卻且可正常使用", () => {
  const battle = setup(["resonance"], 15);
  battle.state.hp.enemy.lieleng = 1000;
  battle.submitCards([]);
  battle.act("skill");
  expect(battle.state.cooldown).toBe(1);
  use(battle, "resonance");
  expect(battle.log.at(-1)).toMatch(/^脈鳴/);
  expect(battle.state.cooldown).toBe(1);
  expect(battle.act("skill")).toBe(false);
  expect(battle.act("basic")).toBe(true);
  expect(battle.state.cooldown).toBe(0);
});

it("木連鎖和木必殺只有前者受弱點加成，萬用卡可湊連鎖", () => {
  const chain = (weakness: number) => {
    const battle = setup(["initiative", "charge"], 8, "qinglv", weakness);
    battle.state.hp.enemy.lieleng = 1000;
    expect(use(battle, "initiative", "charge")).toBe(true);
    expect(battle.log.at(-1)).toMatch(/^靈能連鎖・木/);
    return 1000 - battle.state.hp.enemy.lieleng;
  };
  expect(chain(1)).toBeGreaterThan(chain(0));
  const special = setup(["initiative", "combo", "galestep"], 8, "qinglv", 1);
  special.state.hp.enemy.lieleng = 1000;
  expect(use(special, "initiative", "combo", "galestep")).toBe(true);
  expect(special.log).toEqual([
    "先手",
    "疾風步",
    expect.stringMatching(/^拚命三郎/),
  ]);
});

it("封印可維持兩次敵方行動；本體降防只在第三個弱點露出後生效", () => {
  const sealed = setup(["seal"], 8, "qinglv", 2);
  sealed.state.hp.enemy.lieleng = 1000;
  use(sealed, "seal");
  expect(sealed.state.sealedActions).toBe(2);
  sealed.act("basic");
  expect(sealed.state.sealedActions).toBe(1);
  sealed.submitCards([]);
  sealed.act("basic");
  expect(sealed.state.sealedActions).toBe(0);
  expect(sealed.log.some((line) => line.includes("稜裂"))).toBe(false);

  const bodyDamage = (weakness: number) => {
    const battle = setup([], 8, "qinglv", weakness);
    battle.state.hp.enemy.lieleng = battle.state.hp.enemy.zhangmu = 0;
    battle.submitCards([]);
    battle.act("basic");
    return battle.enemyMax.body - battle.enemyHp;
  };
  expect(bodyDamage(3)).toBeGreaterThan(bodyDamage(2));
});

it("裂稜的稜裂命中後，接下來兩回合都保留降防", () => {
  const battle = setup([], 30, "mingzhu");
  battle.state.hp.enemy.lieleng = 1000;
  battle.state.enemyActions = 1;
  battle.submitCards([]);
  battle.act("basic");
  expect(battle.log.some((line) => line.startsWith("裂稜・稜裂"))).toBe(true);
  expect(battle.state.effects["lieleng:defense"]).toEqual({
    amount: -0.15,
    through: 3,
  });
  battle.submitCards([]);
  battle.act("basic");
  expect(battle.state.round).toBe(3);
  expect(battle.state.effects["lieleng:defense"].through).toBe(3);
  battle.collection.push("seal");
  use(battle, "seal");
  battle.act("basic");
  expect(battle.state.effects["lieleng:defense"]).toBeUndefined();
});

it.each(cardIds)("魔王戰卡片對象及限制 %s", (id) => {
  const battle = setup([id], 14);
  battle.state.hp.enemy.lieleng = 1000;
  battle.state.hp.ours = Math.round(battle.ally.hp * 0.35);
  const hp = battle.state.hp.ours;
  if (id === "escape" || id === "swap" || id === "charge") {
    expect(use(battle, id)).toBe(false);
    expect(battle.collection).toEqual([id]);
    return;
  }
  expect(use(battle, id)).toBe(true);
  expect(battle.collection).toHaveLength(0);
  const bonus = battle.state.effects;
  switch (id) {
    case "power":
      expect(bonus["power:boost"].amount).toBe(1);
      break;
    case "berserk":
      expect(bonus["berserk:boost"].amount).toBe(0.5);
      expect(bonus["berserk:taken"].amount).toBeCloseTo(0.3);
      break;
    case "critical":
      expect(bonus["critical:boost"].amount).toBe(0.5);
      break;
    case "firstaid":
      expect(battle.state.hp.ours - hp).toBe(Math.ceil(battle.ally.hp * 0.5));
      break;
    case "allheal":
      expect(battle.state.hp.ours - hp).toBe(Math.ceil(battle.ally.hp * 0.3));
      break;
    case "drain":
      expect(bonus["drain:drain"].amount).toBe(0.3);
      break;
    case "initiative":
      expect(bonus["initiative:priority"].amount).toBe(1);
      break;
    case "dodge":
      battle.act("basic");
      expect(battle.state.hp.ours).toBe(hp);
      break;
    case "combo":
      expect(battle.log.filter((line) => line.startsWith("縷擊"))).toHaveLength(
        2,
      );
      break;
    case "resonance":
    case "resonance_fire":
    case "resonance_water":
    case "resonance_earth":
    case "resonance_thunder":
      expect(battle.log.some((line) => line.startsWith("脈鳴"))).toBe(true);
      break;
    case "seal":
      expect(battle.state.sealedActions).toBe(1);
      break;
    case "scan":
      expect(bonus["scan:break"]).toEqual({ amount: 0.5, through: 3 });
      break;
    case "wall":
      expect(bonus["wall:defense"].amount).toBe(1);
      break;
  }
});

it("只發卡組和一般攻擊，續戰不返還已消耗的卡", () => {
  const original = bossFixture(14);
  original.chenxi.hand = ["power"];
  const battle = new BossBattle(original, () => 0.5, 14);
  expect(battle.hand).toHaveLength(6);
  expect(
    battle.hand.every(
      ({ id, borrowed }) => !borrowed && (id === "power" || isBasicAttack(id)),
    ),
  ).toBe(true);
  const filler = battle.hand.findIndex(({ id }) => isBasicAttack(id));
  expect(battle.submitCards([filler])).toBe(true);
  battle.act("basic");
  const save = saveBossBattle(original, battle);
  expect(exportSave(save)).not.toContain("basic_");
  const copy = new BossBattle(importSave(exportSave(save)), () => 0.5);
  expect(copy.state).toMatchObject(battle.state);
  expect(copy.hand).toEqual(battle.hand);
  expect(copy.collection).toHaveLength(5);
  const next = copy.hand.findIndex(({ id }) => isBasicAttack(id));
  expect(copy.submitCards([next])).toBe(true);
  expect(copy.collection).toHaveLength(4);
});

it.each([0, 1, 2, 3, 4, 5, 6])("玩家持有 %s 個街區及靈獸格的羈絆", (count) => {
  const save = qualifiedBossFixture();
  save.chenxi.districts = {};
  for (let index = 0; index < count; index++) {
    if (index % 2)
      save.chenxi.districts[index] = {
        owner: "player",
        level: 1,
        invested: 20000,
      };
    else
      save.chenxi.economy.lots[index] = {
        id: "b21",
        owner: "player",
        species: "xishu",
        level: 1,
        xp: 0,
        invested: 20000,
      };
  }
  save.chenxi.districts[10] = { owner: "shadow", level: 1, invested: 20000 };
  expect(bondBonus(save)).toBeCloseTo(Math.min(0.25, count * 0.05));
  expect(bossDamageBonus(save)).toBe(0);
  save.chenxi.job = "鎮罪使";
  expect(bossDamageBonus(save)).toBe(0.15);
});

const effects = [
  ["shuoxin", "boost", "power"],
  ["mingzhu", "guard", "endHeal"],
  ["qinglv", "speed", "power"],
  ["nixin", "power", "defense"],
  ["boleng", "slow", "speed"],
  ["dieyin", "heal", "power"],
  ["shanleng", "slow", "speed"],
  ["qingmang", "speed", "slow"],
  ["zhiyuan", "defense", "elementGuard"],
  ["yuanxin", "slow", "defense"],
] as const;

for (const [species, ...kinds] of effects) {
  for (const [index, kind] of kinds.entries()) {
    it(`${species} 第 ${index + 2} 段追加效果 ${kind}`, () => {
      const rule = beastSkillEffectRules[species]?.[index];
      expect(rule?.[0]).toBe(kind);
      expect(rule?.[1]).not.toBe(0);
      const condition = rule?.[2];
      const timing = { first: true, faster: true, low: true };
      if (
        condition === "first" ||
        condition === "faster" ||
        condition === "low"
      )
        expect(
          skillEffectApplies(condition, "土", {
            ...timing,
            [condition]: false,
          }),
        ).toBe(false);
      else if (condition)
        expect(skillEffectApplies(condition, "土", timing)).toBe(false);
      expect(
        skillEffectApplies(
          condition,
          (condition && ["火", "木", "水", "雷"].includes(condition)
            ? condition
            : "土") as Element,
          timing,
        ),
      ).toBe(true);

      if (condition && ["火", "木", "水", "雷"].includes(condition)) return;
      const battle = setup(["resonance"], index === 0 ? 10 : 20, species);
      battle.state.hp.enemy.lieleng = 1000;
      battle.state.hp.ours = Math.floor(battle.ally.hp * 0.4);
      use(battle, "resonance");
      if (kind === "power")
        expect(1000 - battle.state.hp.enemy.lieleng).toBeGreaterThan(0);
      else if (kind === "heal")
        expect(battle.state.hp.ours).toBeGreaterThan(
          Math.floor(battle.ally.hp * 0.4),
        );
      else
        expect(
          Object.keys(battle.state.effects).some((key) =>
            key.endsWith(`:${kind}`),
          ),
        ).toBe(true);
    });
  }
}

it("三隻單型靈獸保持原招式與指定數值，曦樞可升級而不進化", () => {
  const ids = ["xishu", "lieleng", "zhangmu"] as const;
  for (const [index, id] of ids.entries()) {
    expect(beastRank(30, id)).toBe(0);
    expect(beasts[id].names).toHaveLength(1);
    expect(beastStats(id, 15)).toMatchObject(
      [
        {
          hp: 48,
          attack: 18,
          defense: 18,
          speed: 18,
          name: "曦樞",
          element: "傳說",
        },
        {
          hp: 42,
          attack: 20,
          defense: 14,
          speed: 14,
          name: "裂稜",
          element: "土",
        },
        {
          hp: 55,
          attack: 14,
          defense: 22,
          speed: 8,
          name: "障幕",
          element: "土",
        },
      ][index],
    );
    expect(levelUpBeast({ species: id, level: 1, xp: 0 }, 40)).toMatchObject({
      evolutions: [],
      toLevel: 30,
    });
    expect(isPlayerBeast(id)).toBe(id === "xishu");
  }
  expect(beastStats("xishu", 30).hp).toBeGreaterThan(
    beastStats("xishu", bossTuning.legendary.level).hp,
  );
});

it.each([
  {
    ids: ["power", "critical", "blaze"],
    effects: ["power:boost", "critical:boost", "blaze:defense"],
  },
  {
    ids: ["fullmoon", "tideguard", "drain"],
    effects: ["fullmoon:dodge", "tideguard:defense", "drain:drain"],
  },
  {
    ids: ["initiative", "galestep", "combo"],
    effects: ["initiative:priority", "galestep:priority", "galestep:dodge"],
  },
  {
    ids: ["wall", "rockskin", "earthward"],
    effects: ["wall:defense", "rockskin:defense", "earthward:dodge"],
  },
  {
    ids: ["thunderrush", "paralyze", "judgment"],
    effects: ["thunderrush:priority", "paralyze:slow", "judgment:break"],
  },
] as const)("魔王戰 $ids 只出一次必殺並套用效果", ({ ids, effects }) => {
  const b = setup([...ids]);
  b.state.hp.enemy.lieleng = 5000;
  b.state.hp.ours = 1;
  expect(use(b, ...ids)).toBe(true);
  expect(b.attacks.map((move) => move.skill)).toEqual([b.special.name]);
  for (const effect of effects)
    expect(b.state.effects[effect]?.amount).toBeTruthy();
  if (ids[0] === "fullmoon") expect(b.state.hp.ours).toBeGreaterThan(1);
});

it("魔王戰共鳴合擊與必殺各一次，打倒手下後不追打下一個目標", () => {
  const special = setup(["power", "resonance_fire", "spark"]);
  special.state.hp.enemy.lieleng = 5000;
  use(special, "power", "resonance_fire", "spark");
  expect(special.attacks.map((move) => move.skill)).toEqual([
    special.ally.skill.name,
    special.special.name,
  ]);
  const battle = setup(["spark", "blaze", "judgment"]);
  battle.state.hp.enemy.lieleng = 1;
  use(battle, "spark", "blaze", "judgment");
  expect(battle.attacks.map((move) => move.skill)).toEqual(["星火"]);
  expect(battle.active).toBe("zhangmu");
  expect(battle.state.hp.enemy.zhangmu).toBe(battle.enemyMax.zhangmu);
});

it("第一階段護盾要在三回合內擊破，逾時會回復並強化攻擊", () => {
  const battle = setup();
  expect(battle.shieldActive).toBe(true);
  expect(battle.state.shieldHp).toBe(bossTuning.phaseShield.hp);
  battle.state.shieldHp = 1;
  battle.submitCards([]);
  battle.act("basic");
  expect(battle.state.shieldHp).toBe(0);
  expect(battle.log).toContain("護盾擊破");

  const late = setup([], 30);
  late.state.hp.enemy.lieleng = 1000;
  late.state.hp.ours = late.ally.hp;
  late.state.shieldHp = 10_000;
  late.state.shieldMax = 10_000;
  for (let i = 0; i < bossTuning.phaseShield.rounds; i++) {
    expect(late.submitCards([])).toBe(true);
    expect(late.act("basic")).toBe(true);
  }
  expect(late.state.shieldFailed).toBe(true);
  expect(late.shieldActive).toBe(false);
  expect(late.log.some((line) => line.includes("護盾未破"))).toBe(true);
});

it("第二階段蓄力會先預告，封印卡可以打斷", () => {
  const battle = setup(["seal"]);
  battle.state.hp.enemy.lieleng = 0;
  battle.state.hp.enemy.zhangmu = 0;
  battle.state.hp.enemy.body = battle.enemyMax.body;
  battle.state.bodyRounds = bossTuning.phaseCharge.every - 1;
  battle.state.charge = "telegraph";
  battle.armCharge();
  expect(battle.state.charge).toBe("ready");
  use(battle, "seal");
  expect(battle.state.interruptReady).toBe(true);
  battle.act("basic");
  expect(battle.log).toContain("蓄力被打斷");
  expect(battle.log).not.toContain("蓄力重擊");
});

it("舊魔王戰快照缺少階段目標欄位仍可續戰", () => {
  const save = bossFixture();
  const battle = new BossBattle(save, () => 0.5, 42);
  const raw = JSON.parse(exportSave(saveBossBattle(save, battle)));
  delete raw.chenxi.boss.battle.shieldHp;
  delete raw.chenxi.boss.battle.charge;
  const resumed = new BossBattle(importSave(JSON.stringify(raw)));
  expect(resumed.state.shieldHp).toBe(0);
  expect(resumed.state.charge).toBe("none");
});
