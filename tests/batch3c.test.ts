import { expect, it } from "vitest";
import {
  basicAttackIds,
  battleCards,
  cardIds,
  isBasicAttack,
  isCardId,
  resonanceIds,
} from "../src/data/battle-cards";
import {
  Battle,
  damage,
  matchup,
  resonanceMultiplier,
  settleBattle,
} from "../src/game/battle";
import { dealHand, evaluateSelection } from "../src/game/battle-hand";
import {
  addBattleCards,
  editBattleDeck,
  fillBattleDeck,
  starterBattleDeck,
} from "../src/game/battle-deck";
import { BossBattle, seededBossRandom } from "../src/game/boss-battle";
import { restartChenxi, saveBossBattle } from "../src/game/boss-flow";
import { enterChenxi } from "../src/game/chenxi";
import { drawCard, drawCardTile, grantCard } from "../src/game/card-draw";
import {
  buyBattleGacha,
  drawBattleCardGacha,
  gachaElements,
} from "../src/game/chenxi-shop";
import { applyLifeEvent } from "../src/game/chenxi-life-events";
import { chenxiLifeEvents } from "../src/data/chenxi-life-events";
import { createSave, exportSave, importSave } from "../src/game/saves";
import { bossFixture } from "./boss-fixtures";

const zero = () => 0;
const half = () => 0.5;
const profile = createSave({
  name: "小晴",
  gender: "girl",
  birthday: { month: 5, day: 13 },
  bloodType: "A",
});
const city = enterChenxi(profile);
const enemy = {
  name: "對手",
  level: 1,
  hp: 5000,
  attack: 0,
  defense: 3,
  speed: 0,
  element: "木",
} as const;
const saveWith = (hand: string[], cardBox: string[] = []) => ({
  ...city,
  chenxi: { ...city.chenxi, hand, cardBox },
});
const load = (save: unknown) => importSave(JSON.stringify(save));

it("晨曦市開局擁有指定的 15 張卡，重玩沿用快照", () => {
  expect(city.chenxi.hand).toEqual([
    "spark",
    "critical",
    "resonance_fire",
    "spring",
    "spring",
    "resonance_water",
    "initiative",
    "dodge",
    "resonance",
    "rockskin",
    "rockskin",
    "resonance_earth",
    "seal",
    "seal",
    "resonance_thunder",
  ]);
  expect(city.chenxi.starterDeckGranted).toBe(true);
  expect(city.chenxi.cardBox).toEqual([]);
  const start = {
    ...city.chenxiStart!,
    chenxi: {
      ...city.chenxiStart!.chenxi,
      hand: ["spring"],
      cardBox: ["seal"],
    },
  };
  expect(restartChenxi({ ...city, chenxiStart: start }).chenxi).toMatchObject({
    hand: ["spring"],
    cardBox: ["seal"],
  });
  expect(enterChenxi({ ...profile, chenxiStart: start }).chenxi).toMatchObject({
    hand: ["spring"],
    cardBox: ["seal"],
  });
});

it("舊版正式存檔和晨曦市快照只補發缺少的牌，消耗後讀檔不再補發", () => {
  const legacy = {
    ...profile,
    stage: "chenxi",
    chenxi: { hand: ["spring"] },
    chenxiStart: {
      ...profile,
      stage: "chenxi",
      chenxi: { hand: ["spark"], cardBox: ["spring", "spring"] },
    },
  };
  const save = load(legacy);
  expect(save.chenxi.hand).toHaveLength(15);
  expect(save.chenxi.hand.filter((id) => id === "spring")).toHaveLength(2);
  expect([...save.chenxi.hand].sort()).toEqual([...starterBattleDeck].sort());
  expect(save.chenxiStart?.chenxi).toMatchObject({
    starterDeckGranted: true,
    cardBox: ["spring", "spring"],
  });
  expect(save.chenxiStart?.chenxi.hand).toHaveLength(13);
  expect(load(save)).toEqual(save);
  save.chenxi.hand = [];
  expect(load(save).chenxi.hand).toEqual([]);
});

it("舊版超過 30 張按階級穩定排序，快照也排除一般攻擊與未知卡", () => {
  const hand = [
    ...Array(29).fill("power"),
    "spring",
    "spark",
    "judgment",
    "basic_fire",
    "過期",
  ];
  const legacy = {
    ...profile,
    stage: "chenxi",
    chenxi: { hand, cardBox: ["wall", "basic_wood"] },
    stageSnapshots: {
      high: {
        ...profile,
        stage: "high",
        chenxi: { hand, cardBox: ["basic_water"] },
      },
    },
  };
  const save = load(legacy);
  const top = ["judgment", ...Array(29).fill("power")];
  expect(save.chenxi.hand).toEqual(top);
  expect(save.chenxi.cardBox.slice(0, 3)).toEqual(["wall", "spring", "spark"]);
  expect(save.chenxi.cardBox.filter((id) => id === "spring")).toHaveLength(2);
  expect(save.stageSnapshots.high?.chenxi).toMatchObject({
    hand: top,
    cardBox: ["spring", "spark"],
    starterDeckGranted: false,
  });
  expect(load(save)).toEqual(save);
});

it("卡匣在 29／30 張時安置新牌，允許空卡組且拒絕第 31 張與戰鬥中編輯", () => {
  const save = saveWith(Array(29).fill("spark"));
  expect(addBattleCards(save.chenxi, ["spring", "seal", "basic_fire"])).toEqual(
    { hand: [...save.chenxi.hand, "spring"], cardBox: ["seal"] },
  );
  const full = grantCard(grantCard(save, { kind: "battle", id: "spring" }), {
    kind: "battle",
    id: "seal",
  });
  const cards = [...full.chenxi.hand, ...full.chenxi.cardBox];
  const emptyDeck = { hand: [], cardBox: cards };
  expect(editBattleDeck(full, emptyDeck).chenxi).toMatchObject(emptyDeck);
  expect(editBattleDeck(full, { hand: cards, cardBox: [] })).toBe(full);
  expect(editBattleDeck(full, emptyDeck, true)).toBe(full);
  const bossSave = bossFixture();
  const battling = saveBossBattle(bossSave, new BossBattle(bossSave));
  expect(
    editBattleDeck(battling, { hand: [], cardBox: battling.chenxi.hand }),
  ).toBe(battling);
  const bought = buyBattleGacha(
    { ...full, cash: 20000 },
    { kind: "battleGacha", element: "水" },
    () => 0.99,
  )!.save;
  expect(bought.chenxi.cardBox).toEqual(["seal", "resonance_water"]);
});

it("人生無常得卡按卡組上限安置，失卡與交換也能取出卡匣的牌", () => {
  const event = (n: number) => chenxiLifeEvents.find(({ no }) => no === n)!;
  const full = saveWith(Array(30).fill("spark"));
  expect(
    applyLifeEvent(full, event(26), "player", zero)?.save.chenxi.cardBox,
  ).toHaveLength(1);
  const stored = saveWith([], ["resonance_water"]);
  stored.chenxi.mapHand = [];
  expect(
    applyLifeEvent(stored, event(27), "player", zero)?.save.chenxi.cardBox,
  ).toEqual([]);
  expect(
    applyLifeEvent(stored, event(28), "shadow", zero)?.save.chenxi.cardBox,
  ).toEqual([]);
  const twins = saveWith(["resonance_water"], ["resonance_water"]);
  twins.chenxi.mapHand = [];
  expect(
    applyLifeEvent(twins, event(27), "player", half)?.save.chenxi,
  ).toMatchObject({ hand: ["resonance_water"], cardBox: [] });
});

it("S 共鳴進入戰鬥商店、抽卡與掉落池，一般攻擊只用於戰鬥", () => {
  expect(resonanceIds).toHaveLength(5);
  const random = seededBossRandom(11);
  const shop = new Set<string>(
    gachaElements.flatMap((element) =>
      Array.from({ length: 250 }, () => drawBattleCardGacha(element, random)!),
    ),
  );
  const drops = new Set<string>(
    Array.from({ length: 1200 }, () => drawCard(random, true).id),
  );
  const draws = new Set<string>(
    Array.from({ length: 2200 }, () => drawCardTile(random).id),
  );
  for (const id of resonanceIds) {
    expect(battleCards[id]).toMatchObject({
      grade: "S",
      short: "靈獸合擊",
      description: "靈獸立刻合擊一次（同屬性靈獸更強）",
    });
    for (const pool of [shop, drops, draws]) expect(pool.has(id)).toBe(true);
  }
  for (const id of basicAttackIds) {
    expect(isCardId(id)).toBe(false);
    for (const pool of [shop, drops, draws]) expect(pool.has(id)).toBe(false);
  }
});

it.each([
  [0, 5],
  [1, 5],
  [15, 5],
  [25, 5],
  [27, 3],
  [29, 1],
  [30, 0],
])("卡組 %i 張時依火水木土雷順序補 %i 張，各屬性最多一張", (size, count) => {
  const chosen = Array<string>(size).fill("spark");
  expect(fillBattleDeck([...chosen, "過期", "basic_fire"])).toEqual([
    ...chosen,
    ...basicAttackIds.slice(0, count),
  ]);
});

it("起始牌組補到 20 張後可自動完成戰鬥", () => {
  const battle = new Battle(city, { ...enemy, hp: 130 }, half);
  expect(battle.collection).toEqual([...starterBattleDeck, ...basicAttackIds]);
  expect(battle.hand).toHaveLength(8);
  battle.auto();
  expect(battle.outcome).toMatch(/win|loss/);
});

it("一般戰與追獵者戰逐張用完五張普攻後可自動攻擊收尾", () => {
  const normal = new Battle(saveWith([]), enemy, half);
  const save = bossFixture(20);
  save.chenxi.hand = [];
  const boss = new BossBattle(save, half);
  for (let left = 5; left > 0; left--) {
    expect(normal.hand).toHaveLength(left);
    expect(boss.hand).toHaveLength(left);
    expect(normal.play({ kind: "cards", indices: [0] })).toBe(true);
    expect(boss.submitCards([0])).toBe(true);
    expect(boss.act("basic")).toBe(true);
  }
  expect(normal.collection).toEqual([]);
  expect(boss.collection).toEqual([]);
  normal.enemyHp = 1;
  normal.auto();
  expect(normal.outcome).toBe("win");
  boss.state.hp.enemy = { lieleng: 0, zhangmu: 0, body: 1 };
  expect(boss.needsAutomaticCards).toBe(true);
  expect(boss.submitCards([])).toBe(true);
  expect(boss.outcome).toBe("win");
});

it("全輔助手牌換入一張可攻擊的牌，包含一般攻擊，且不借牌", () => {
  const hand = dealHand([...Array(8).fill("seal"), "basic_fire"], () => 0.999);
  expect(hand.filter(({ id }) => id === "seal")).toHaveLength(7);
  expect(hand.filter(({ id }) => id === "basic_fire")).toHaveLength(1);
  expect(hand.every(({ borrowed }) => !borrowed)).toBe(true);
  const pool = dealHand(
    [
      "basic_thunder",
      "basic_thunder",
      "basic_thunder",
      "basic_fire",
      "basic_fire",
      "basic_fire",
    ],
    half,
  );
  const select = (id: string) =>
    pool.flatMap((card, i) => (card.id === id ? [i] : []));
  expect(evaluateSelection(pool, select("basic_fire")).kind).toBe("special");
  expect(evaluateSelection(pool, select("basic_fire").slice(0, 2)).kind).toBe(
    "chain",
  );
  expect(evaluateSelection(pool, select("basic_thunder")).kind).toBe("special");
  expect(
    evaluateSelection(pool, select("basic_thunder").slice(0, 2)).kind,
  ).toBe("effects");
});

it.each(basicAttackIds)("一般攻擊 %s 以 0.5 威力及卡片屬性命中", (id) => {
  const battle = new Battle(saveWith([]), enemy, half);
  battle.collection.splice(0, Infinity, id);
  expect(battle.play({ kind: "cards", indices: [0] })).toBe(true);
  const dealt = damage(
    battle.hero.attack,
    0.5,
    enemy.defense,
    half,
    matchup(battleCards[id].element, enemy.element),
  );
  expect(battle.enemyHp).toBe(enemy.hp - dealt);
  expect(battle.log[0]).toBe("一般攻擊");
  expect(battle.log[1]).toMatch(new RegExp(`^一般攻擊 −${dealt}`));
  expect(battle.collection).toEqual([]);
});

it("空牌庫自動以無屬性一般攻擊收尾，一般攻擊從不寫進結算存檔", () => {
  const normal = new Battle(saveWith([]), { ...enemy, hp: 1 }, half);
  expect(normal.collection.every(isBasicAttack)).toBe(true);
  normal.collection.splice(0);
  expect(normal.play({ kind: "cards", indices: [] })).toBe(true);
  expect(normal.log).toEqual(["一般攻擊 −1"]);
  expect(exportSave(settleBattle(normal, half).save)).not.toContain("basic_");

  const boss = new BossBattle(bossFixture(), half);
  boss.collection.splice(0);
  boss.state.hp.enemy = { lieleng: 0, zhangmu: 0, body: 1 };
  expect(boss.needsAutomaticCards).toBe(true);
  expect(boss.submitCards([])).toBe(true);
  expect(boss.log).toEqual(["一般攻擊 −1"]);
  expect(boss.outcome).toBe("win");
  expect(exportSave(saveBossBattle(boss.save, boss))).not.toContain("basic_");
});

it("自動戰鬥可以打完 200 組固定種子的牌組及全限制牌組", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const rng = seededBossRandom(seed);
    const hand = Array.from(
      { length: Math.floor(rng() * 31) },
      () => cardIds[Math.floor(rng() * cardIds.length)],
    );
    const battle = new Battle(
      saveWith(hand),
      { ...enemy, hp: 130, attack: 3 },
      rng,
    );
    battle.auto();
    expect(battle.outcome).toMatch(/win|loss/);
  }
  const battle = new Battle(
    saveWith(Array(30).fill("swap")),
    { ...enemy, hp: 4 },
    half,
  );
  battle.auto();
  expect(battle.outcome).toBe("win");
  expect(battle.log[0]).toMatch(/^一般攻擊/);
});

it("共鳴倍率包含全部同屬性、相剋、保底及傳說靈獸", () => {
  for (let count = 0; count <= 3; count++)
    expect(resonanceMultiplier(Array(count).fill("resonance_fire"), "火")).toBe(
      1 + count * 0.25,
    );
  expect(resonanceMultiplier(["resonance_water"], "火")).toBe(0.75);
  expect(
    resonanceMultiplier(
      ["resonance_water", "resonance_fire", "resonance_earth", "spark"],
      "火",
    ),
  ).toBe(1);
  expect(resonanceMultiplier(Array(4).fill("resonance_water"), "火")).toBe(
    0.25,
  );
  expect(resonanceMultiplier(resonanceIds, "傳說")).toBe(1);
});

it("共鳴助攻與首回合助攻共用倍率，必殺保留每張共鳴助攻", () => {
  const save = bossFixture(4, "shuoxin");
  const one = (ids: string[]) => {
    const battle = new Battle(save, enemy, half);
    battle.collection.splice(0, Infinity, ...ids);
    expect(
      battle.play({ kind: "cards", indices: battle.hand.map((_, i) => i) }),
    ).toBe(true);
    return battle;
  };
  const chain = one(["resonance_fire", "resonance_fire"]);
  const ally = chain.ally!;
  const expected = damage(
    ally.attack,
    ally.skill.powers[0],
    enemy.defense,
    half,
    matchup(ally.element, enemy.element),
    1.5,
  );
  expect(
    chain.log.filter((line) => line.includes(`共鳴 ×1.5 −${expected}`)),
  ).toHaveLength(3);
  const special = one(["resonance_fire", "resonance_fire", "power"]);
  expect(special.log).toContain("炎能共鳴");
  expect(special.log.filter((line) => line.includes("共鳴 ×1.5"))).toHaveLength(
    3,
  );
});

it("馭獸師必殺的增攻只套在主角，助攻仍使用共鳴倍率", () => {
  const save = bossFixture(4, "shuoxin");
  save.chenxi.job = "馭獸師";
  save.chenxi.jobLevel = 2;
  const battle = new Battle(save, enemy, half);
  battle.collection.splice(
    0,
    Infinity,
    "resonance_fire",
    "resonance_fire",
    "power",
  );
  expect(battle.play({ kind: "cards", indices: [0, 1, 2] })).toBe(true);
  const ally = battle.ally!;
  const dealt = damage(
    ally.attack,
    ally.skill.powers[0],
    enemy.defense,
    half,
    matchup(ally.element, enemy.element),
    1.5,
  );
  expect(
    battle.log.filter((line) => line.includes(`共鳴 ×1.5 −${dealt}`)),
  ).toHaveLength(4);
  expect(battle.log).toContain("炎能共鳴");
  expect(battle.currentAttack).toBeCloseTo(battle.hero.attack * 2 * 1.2);
});

it("追獵者戰的共鳴倍率可傳到下一階段，補牌張數也隨舊版快照讀取後保存", () => {
  const save = bossFixture(4, "shuoxin");
  save.chenxi.hand = ["resonance_fire"];
  const old = load({
    ...save,
    chenxi: {
      ...save.chenxi,
      boss: {
        phase: "ready",
        battle: {
          beast: { species: "shuoxin", level: 4 },
          enemyOrder: ["lieleng", "zhangmu", "body"],
          hp: { ours: 42, enemy: { lieleng: 300, zhangmu: 400, body: 700 } },
          cooldown: 0,
          sealedActions: 0,
          round: 2,
          enemyActions: 1,
          dealSeed: 714,
        },
      },
    },
  });
  const battle = new BossBattle(old, half);
  expect(battle.collection).toEqual(["resonance_fire", ...basicAttackIds]);
  battle.collection.splice(1);
  expect(battle.submitCards([0])).toBe(true);
  expect(battle.log.some((line) => line.includes("共鳴 ×1.25"))).toBe(true);
  const parsed = load(saveBossBattle(old, battle));
  expect(load(parsed)).toEqual(parsed);
  expect(parsed.chenxi.boss.battle?.fillerCounts).toEqual([0, 0, 0, 0, 0]);
  const resumed = new BossBattle(parsed, half);
  expect(resumed.collection).toEqual([]);
  expect(resumed.act("basic")).toBe(true);
  expect(resumed.log.some((line) => line.includes("共鳴 ×1.25"))).toBe(true);
});
