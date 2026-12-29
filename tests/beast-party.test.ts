import { expect, it } from "vitest";
import { Battle, settleBattle } from "../src/game/battle";
import { applyBeastXp, growBeastsAtStart } from "../src/game/beast-growth";
import {
  beastLabel,
  grantBeast,
  joinParty,
  moveToHouse,
  ownedBeasts,
  setLead,
  swapIntoParty,
} from "../src/game/beast-party";
import { normalizeBeasts } from "../src/game/beast-party-schema";
import { BossBattle } from "../src/game/boss-battle";
import {
  defeatBoss,
  resolveLegendary,
  restartChenxi,
  saveBossBattle,
} from "../src/game/boss-flow";
import { carryOver, chenxiRating, totalAssets } from "../src/game/campaign";
import { chenxiStep, enterChenxi } from "../src/game/chenxi";
import {
  equipBeast,
  equippedBeastStats,
  freeBeastGear,
} from "../src/game/chenxi-gear";
import {
  stationBeast,
  stationCandidates,
  releaseStation,
} from "../src/game/chenxi-stations";
import {
  createSave,
  exportSave,
  importSave,
  SAVE_VERSION,
} from "../src/game/saves";
import { beastStats } from "../src/data/beasts";
import { beastProfile, testBeast, withLead, withParty } from "./beast-fixtures";

const city = () => enterChenxi(createSave(beastProfile));
const lead = testBeast("shuoxin", 5, 3);
const second = testBeast("shuoxin", 2, 0, "b2");
const legacy = (species: string, level: number, xp = 0) => ({
  species,
  level,
  xp,
});

it("舊存檔及階段快照按隊伍、靈獸之家、格號補編號（I1、I3、I4）", () => {
  const save = city();
  const chenxi = {
    ...save.chenxi,
    beast: legacy("shuoxin", 5, 3),
    economy: {
      ...save.chenxi.economy,
      beastHouse: [legacy("nixin", 1), legacy("qinglv", 2)],
      lots: {
        29: { ...legacy("qinglv", 1), owner: "shadow", invested: 0 },
        20: { ...legacy("mingzhu", 1), owner: "player", invested: 0 },
      },
      gear: {
        ...save.chenxi.economy.gear,
        beastOwned: { "claw-1": 1 },
        beastEquipped: { shuoxin: "claw-1" },
      },
    },
  };
  const { party: _party, beastSeq: _seq, ...old } = chenxi;
  const loaded = importSave(
    JSON.stringify({
      ...save,
      chenxi: old,
      chenxiStart: { ...save.chenxiStart, chenxi: old },
      stageSnapshots: { junior: { ...save, stage: "junior", chenxi: old } },
    }),
  );
  expect(SAVE_VERSION).toBe(1);
  expect(createSave(beastProfile).chenxi).toMatchObject({
    party: [],
    beastSeq: 0,
  });
  expect(save.chenxi).toMatchObject({ party: [], beastSeq: 0, beast: null });
  for (const snapshot of [
    loaded,
    loaded.chenxiStart!,
    loaded.stageSnapshots.junior!,
  ]) {
    expect(snapshot.chenxi).toMatchObject({
      party: [lead],
      beast: lead,
      beastSeq: 5,
      economy: {
        beastHouse: [
          { id: "b2", ...legacy("nixin", 1) },
          { id: "b3", ...legacy("qinglv", 2) },
          { id: "b4", ...legacy("mingzhu", 1) },
        ],
        lots: {},
        gear: { beastOwned: { "claw-1": 1 }, beastEquipped: { b1: "claw-1" } },
      },
    });
    expect(normalizeBeasts(snapshot.chenxi)).toEqual(snapshot.chenxi);
  }
  const exported = exportSave(loaded);
  expect(exportSave(importSave(exported))).toBe(exported);
});

it("隊伍優先、過濾非法種類、溢出入家、修復重複與空 ID（I1–I4）", () => {
  const save = city();
  const party = [
    lead,
    second,
    testBeast("nixin", 1, 0, "b2"),
    testBeast("qinglv", 1, 0, ""),
    testBeast("boleng", 1, 0, "bad"),
    testBeast("mingzhu", 1, 0, "b20"),
    testBeast("lieleng", 1, 0, "b3"),
  ];
  const loaded = importSave(
    JSON.stringify({
      ...save,
      chenxi: { ...save.chenxi, party, beast: second, beastSeq: 1 },
    }),
  );
  expect(loaded.chenxi.beast).toEqual(lead);
  expect(loaded.chenxi.party.map(({ id }) => id)).toEqual([
    "b1",
    "b2",
    "b21",
    "b22",
    "b23",
  ]);
  expect(loaded.chenxi.economy.beastHouse).toEqual([party[5]]);
  expect(loaded.chenxi.beastSeq).toBe(23);
  const invalid = {
    ...save,
    chenxi: { ...save.chenxi, party: [party[6]], beast: lead },
  };
  expect(importSave(JSON.stringify(invalid)).chenxi).toMatchObject({
    beast: null,
    party: [],
  });
});

it("遷移種類裝備至第一隻，容量依擁有者順序並清除非法鍵（I5、I6）", () => {
  const save = withLead(city(), lead);
  const gear = save.chenxi.economy.gear;
  save.chenxi.economy.beastHouse = [second, testBeast("nixin", 2, 0, "b3")];
  save.chenxi.economy.lots = {
    20: { ...testBeast("qinglv", 2, 0, "b4"), owner: "shadow", invested: 0 },
  };
  gear.beastOwned = { "claw-2": 1, "claw-1": 1 };
  gear.beastEquipped = {
    shuoxin: "claw-2",
    b3: "claw-2",
    b4: "claw-1",
    b500: "claw-1",
    qinglv: "claw-1",
    b2: "bad",
    nixin: null,
  };
  const clean = importSave(exportSave(save)).chenxi.economy.gear;
  expect(clean.beastEquipped).toEqual({ b1: "claw-2" });
  expect(clean.beastOwned).toEqual(gear.beastOwned);
  expect(freeBeastGear(clean, "claw-2")).toBe(0);
  expect(freeBeastGear(clean, "claw-1")).toBe(1);
});

it("隊伍加入、移出、換主力保留順序、個體與裝備", () => {
  const initial = withLead(city(), lead);
  initial.chenxi.economy.gear.beastOwned = { "claw-1": 1 };
  const first = grantBeast(initial, "shuoxin", 2);
  expect(first.destination).toBe("party");
  expect(first.beast).toEqual(second);
  let save = equipBeast(first.save, "b2", "claw-1");
  expect(equipBeast(save, "b1", "claw-1")).toBe(save);
  expect(equipBeast(save, "b2", "claw-1")).toBe(save);
  expect(beastLabel(save, lead)).toBe("爍芯 #1");
  expect(beastLabel(save, second)).toBe("爍芯 #2");
  const third = grantBeast(save, "nixin", 1);
  save = setLead(third.save, third.beast.id);
  expect(save.chenxi.party).toEqual([third.beast, lead, second]);
  expect(save.chenxi.beast).toEqual(third.beast);
  expect(setLead(save, "other")).toBe(save);
  const inBattle = saveBossBattle(save, new BossBattle(save));
  expect(setLead(inBattle, lead.id)).toBe(inBattle);
  expect(moveToHouse(inBattle, third.beast.id)).toBe(inBattle);
  const moved = moveToHouse(save, third.beast.id);
  expect(moved.chenxi.beast).toEqual(lead);
  expect(moved.chenxi.economy.beastHouse).toEqual([third.beast]);
  expect(joinParty(moved, third.beast.id).chenxi.party).toEqual([
    lead,
    second,
    third.beast,
  ]);
  const one = moveToHouse(moved, second.id);
  expect(moveToHouse(one, lead.id)).toBe(one);
  expect(beastLabel(one, second)).toBe("爍芯 #2");
  expect(one.chenxi.economy.gear.beastEquipped).toEqual({ b2: "claw-1" });
  expect(equipBeast(one, "b2", null).chenxi.economy.gear.beastEquipped).toEqual(
    {},
  );
});

it("滿隊及空隊的加入去向，曦樞重玩保有進度且不成為初始主力", () => {
  const empty = grantBeast(city(), "nixin", 1);
  expect(empty.destination).toBe("house");
  expect(empty.save.chenxi.beast).toBeNull();
  const start = withLead(city(), lead);
  const full = Array.from({ length: 4 }).reduce(
    (save: typeof start) => grantBeast(save, "nixin", 2).save,
    start,
  );
  const reserve = grantBeast(full, "mingzhu", 3);
  expect(reserve.destination).toBe("house");
  expect(reserve.save.chenxi.beastSeq).toBe(6);
  expect(joinParty(reserve.save, reserve.beast.id)).toBe(reserve.save);
  const swapped = swapIntoParty(reserve.save, reserve.beast.id, "b2");
  expect(swapped.chenxi.party.map(({ id }) => id)).toEqual([
    "b1",
    "b3",
    "b4",
    "b5",
    "b6",
  ]);
  expect(swapped.chenxi.economy.beastHouse).toEqual([full.chenxi.party[1]]);
  expect(swapIntoParty(reserve.save, reserve.beast.id, "missing")).toBe(
    reserve.save,
  );
  expect(swapIntoParty(reserve.save, "missing", "b2")).toBe(reserve.save);
  const inBossFight = saveBossBattle(
    reserve.save,
    new BossBattle(reserve.save),
  );
  expect(swapIntoParty(inBossFight, reserve.beast.id, "b2")).toBe(inBossFight);
  expect(
    resolveLegendary(defeatBoss(full), () => 0).chenxi.economy.beastHouse[0],
  ).toEqual(testBeast("xishu", 15, 0, "b6"));
  const caught = resolveLegendary(defeatBoss(start), () => 0);
  expect(caught.chenxi.party[1]).toEqual(testBeast("xishu", 15, 0, "b2"));
  const trained = withParty(caught, [lead, testBeast("xishu", 19, 12, "b2")]);
  const replay = restartChenxi(trained);
  expect(replay.chenxi.beast).toBeNull();
  expect(replay.chenxi.economy.beastHouse).toEqual([
    testBeast("xishu", 19, 12, "b3"),
  ]);
  expect(resolveLegendary(replay, () => 0).chenxi.economy.beastHouse).toEqual(
    replay.chenxi.economy.beastHouse,
  );
});

it("同種個體裝備獨立且隨主力、駐守與帶走資料生效", () => {
  let save = withParty(city(), [lead, second]);
  save.cash = 100_000;
  save.chenxi.economy.gear.beastOwned = { "claw-1": 1 };
  save = equipBeast(save, second.id, "claw-1");
  expect(equippedBeastStats(save, lead)).toEqual(
    beastStats(lead.species, lead.level),
  );
  const equipped = equippedBeastStats(save, second);
  expect(equipped.attack).toBeGreaterThan(
    beastStats(second.species, second.level).attack,
  );
  const switched = setLead(save, second.id);
  expect(new Battle(switched).ally).toEqual(equipped);
  expect(new BossBattle(switched).ally.attack).toBe(equipped.attack);
  expect(stationBeast(switched, 20, second.id)).toBe(switched);
  switched.chenxi.districts[1] = { owner: "player", level: 1, invested: 20000 };
  const resting = moveToHouse(switched, second.id);
  expect(stationCandidates(resting, 1).map(({ beast }) => beast.id)).toEqual([
    second.id,
  ]);
  const stationed = stationBeast(resting, 1, second.id);
  expect(stationed.chenxi.economy.lots[1].id).toBe(second.id);
  expect(ownedBeasts(stationed).map(({ where }) => where)).toEqual([
    "party",
    "lot",
  ]);
  const carried = carryOver(stationed);
  expect(carried).toMatchObject({
    party: [lead],
    beastHouse: [second],
    beasts: [lead, second],
    cash: totalAssets(stationed),
  });
  expect(carried.gear.beastEquipped).toEqual({});
  expect(chenxiRating(stationed).caught).toBe(2);
  const recalled = releaseStation(stationed, 1);
  expect(recalled.chenxi.economy.beastHouse).toEqual([second]);
  expect(recalled.chenxi.economy.gear).toEqual({
    ...save.chenxi.economy.gear,
    beastEquipped: {},
  });
});

it.each([
  [1, 1],
  [7, 3],
  [0, 0],
])("結算 %i 經驗時每隊員分到 %i", (xp, companionXp) => {
  const save = withParty(city(), [
    lead,
    second,
    testBeast("xishu", 30, 0, "b3"),
  ]);
  const enemy = {
    ...beastStats("nixin", 1),
    species: "nixin" as const,
    level: (xp - 15) / 3,
  };
  const battle = new Battle(save, enemy);
  battle.outcome = "win";
  const result = settleBattle(battle, () => 1);
  expect(result).toMatchObject({
    xp,
    companionXp,
    levelUps: [],
    upgraded: null,
    beastLevelUp: null,
  });
  expect(result.save.chenxi.party).toEqual([
    applyBeastXp(lead, xp).beast,
    applyBeastXp(second, companionXp).beast,
    save.chenxi.party[2],
  ]);
  expect(result.save.chenxi.beast).toEqual(result.save.chenxi.party[0]);
});

it("自動戰鬥可讓隊員進化，落敗與逃脫沒有經驗，過起點升全隊與駐守", () => {
  const save = withParty(city(), [
    lead,
    testBeast("mingzhu", 9, 359, "b2"),
    testBeast("xishu", 19, 0, "b3"),
    testBeast("nixin", 30, 0, "b4"),
  ]);
  save.chenxi.economy.beastHouse = [testBeast("nixin", 4, 1, "b5")];
  save.chenxi.economy.lots = {
    20: { ...testBeast("qinglv", 6, 1, "b6"), owner: "player", invested: 0 },
  };
  const battle = new Battle(save, {
    ...beastStats("nixin", 1),
    species: "nixin",
    level: 1,
  });
  battle.automatic = true;
  for (const outcome of ["escape", "loss"] as const) {
    battle.outcome = outcome;
    expect(settleBattle(battle).save.chenxi.party).toEqual(save.chenxi.party);
  }
  battle.outcome = "win";
  const result = settleBattle(battle);
  expect(result).toMatchObject({
    xp: 13,
    companionXp: 6,
    beastLevelUp: null,
    levelUps: [{ beast: { id: "b2", level: 10 }, evolutions: [{ level: 10 }] }],
  });
  expect(result.save.chenxi.economy).toEqual(save.chenxi.economy);
  const growth = growBeastsAtStart(save);
  expect(growth.chenxi.party.map(({ level }) => level)).toEqual([
    6, 10, 20, 30,
  ]);
  expect(growth.beastLevelUps[2].evolutions).toEqual([]);
  expect(growth.chenxi.economy.beastHouse).toEqual(
    save.chenxi.economy.beastHouse,
  );
  expect(growth.chenxi.economy.lots[20]).toMatchObject({
    id: "b6",
    level: 7,
  });
  for (const steps of [1, 2])
    expect(
      chenxiStep({ ...save, boardTile: 47, previousTile: 46 }, steps).save
        .chenxi.party,
    ).toEqual(growth.chenxi.party);
  expect(growBeastsAtStart(city()).beastLevelUps).toEqual([]);
});
