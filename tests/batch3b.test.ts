import { expect, it, vi } from "vitest";
import { districtTileIds } from "../src/data/chenxi-board";
import { partyTuning } from "../src/data/beast-party";
import { chenxiLifeEvents } from "../src/data/chenxi-life-events";
import { stockIds } from "../src/data/chenxi-stocks";
import {
  Battle,
  encounter,
  habitats,
  settleBattle,
  wildBeastEnemy,
} from "../src/game/battle";
import { rollCapture } from "../src/game/beast-capture";
import {
  stationBeast,
  stationCandidates,
  withDistricts,
} from "../src/game/chenxi-stations";
import {
  captureGuardian,
  captureShadowGuardian,
} from "../src/game/chenxi-guardians";
import { applyLifeEvent, drawLifeEvent } from "../src/game/chenxi-life-events";
import { drawCardTile } from "../src/game/card-draw";
import { paySalary, salary, toll } from "../src/game/chenxi";
import { shadowTurn } from "../src/game/chenxi-shadow";
import { importSave, exportSave } from "../src/game/saves";
import { bossFixture } from "./boss-fixtures";

const station = { id: "b2", species: "qinglv", level: 9, xp: 12 };
const shadowStation = { ...station, id: "b3", owner: "shadow", invested: 0 };
const playerLand = { owner: "player", level: 2, invested: 40000 } as const;
const shadowLand = { owner: "shadow", level: 2, invested: 40000 } as const;
const sequence =
  (...numbers: number[]) =>
  () =>
    numbers.shift() ?? 0;

function fixture() {
  const save = bossFixture(9);
  save.cash = 50000;
  save.chenxi.jobLevel = 2;
  save.chenxi.beastSeq = 3;
  save.chenxi.districts = { 1: playerLand, 4: shadowLand };
  save.chenxi.economy.lots = { 4: shadowStation };
  save.chenxi.economy.beastHouse = [station];
  save.chenxi.hand = ["spark"];
  save.chenxi.mapHand = ["waiver"];
  save.chenxi.shadow = {
    ...save.chenxi.shadow,
    active: true,
    cash: 50000,
    jobLevel: 2,
    mapHand: ["freeze"],
    tile: 47,
  };
  return save;
}

it("戰鬥格分布包含全部十種野生靈獸", () => {
  expect(habitats).toEqual({
    8: ["qinglv", "dieyin", "nixin"],
    26: ["mingzhu", "boleng", "yuanxin"],
    43: ["shanleng", "qingmang"],
    49: ["shuoxin", "zhiyuan"],
    54: ["shuoxin", "nixin", "qingmang"],
  });
  expect(new Set(Object.values(habitats).flat())).toEqual(
    new Set(partyTuning.wildSpecies),
  );
});

it("派駐候選、免費換位、唯一隊員限制、傳說限制、頭目限制與裝備歸還", () => {
  const save = fixture();
  save.chenxi.economy.beastHouse.push({
    ...station,
    id: "b4",
    species: "xishu",
  });
  save.chenxi.economy.gear.beastOwned = { "claw-1": 1 };
  save.chenxi.economy.gear.beastEquipped = { b2: "claw-1" };
  expect(stationCandidates(save, 1).map(({ beast }) => beast.id)).toEqual([
    "b2",
  ]);
  for (const [tile, id] of [
    [1, "b1"],
    [1, "b4"],
    [4, "b2"],
    [20, "b2"],
  ] as const)
    expect(stationBeast(save, tile, id)).toBe(save);
  const stationed = stationBeast(save, 1, "b2");
  expect(stationed.chenxi.economy.lots[1]).toEqual({
    ...station,
    owner: "player",
    invested: 0,
  });
  expect(stationed.chenxi.economy.gear.beastEquipped).toEqual({});
  expect(stationed.chenxi.economy.gear.beastOwned).toEqual({ "claw-1": 1 });
  expect(stationed.cash).toBe(save.cash);
  expect(stationed.chenxi.districts).toEqual(save.chenxi.districts);
  const swapped = stationBeast(stationed, 1, "b1");
  expect(swapped.chenxi.party).toEqual([station]);
  expect(swapped.chenxi.economy.lots[1].id).toBe("b1");
  expect(toll(stationed, 1) - toll(save, 1)).toBe(2700);
  const transferred = withDistricts(swapped, { 1: shadowLand, 4: playerLand });
  expect(transferred.chenxi.economy.lots).toEqual({});
  expect(transferred.chenxi.economy.beastHouse.at(-1)).toEqual(
    save.chenxi.party[0],
  );
  const blocked = structuredClone(save);
  Object.assign(blocked.chenxi.boss, { battle: {} });
  expect(stationCandidates(blocked, 1)).toEqual([]);
});

it("舊存檔與快照退還 4,000 元，保留玩家靈獸並清掉影的舊空地", () => {
  const legacy = fixture();
  legacy.chenxi.economy.beastHouse = [];
  legacy.chenxi.economy.lots = {
    29: { ...station, owner: "player", invested: 4000 },
    42: shadowStation,
  };
  const { lifeEffects, ...oldChenxi } = legacy.chenxi;
  const { skipTurn, doubleSalary, ...shadow } = oldChenxi.shadow;
  expect([lifeEffects.skipTurn, skipTurn, doubleSalary]).toEqual([
    false,
    false,
    false,
  ]);
  const old = { ...legacy, chenxi: { ...oldChenxi, shadow } };
  const loaded = importSave(
    JSON.stringify({
      ...old,
      chenxiStart: old,
      stageSnapshots: { junior: { ...old, stage: "junior" } },
    }),
  );
  for (const snapshot of [
    loaded,
    loaded.chenxiStart!,
    loaded.stageSnapshots.junior!,
  ]) {
    expect(snapshot.cash).toBe(54000);
    expect(snapshot.chenxi.economy.lots).toEqual({});
    expect(snapshot.chenxi.economy.beastHouse).toEqual([station]);
    expect(snapshot.chenxi.lifeEffects).toEqual({
      skipTurn: false,
      doubleSalary: false,
    });
    expect(snapshot.chenxi.shadow).toMatchObject({
      skipTurn: false,
      doubleSalary: false,
    });
  }
  expect(importSave(exportSave(loaded))).toEqual(loaded);
});

it("野生守護靈獸的收服門檻和影的必定收服與街區轉移", () => {
  const save = fixture();
  const guardian = { species: "qinglv", level: 5 } as const;
  expect(
    captureGuardian(save, 7, guardian, "win", () => 0.29)?.capture?.beast,
  ).toMatchObject(guardian);
  const missed = captureGuardian(save, 7, guardian, "win", () => 0.31)!;
  expect(missed.capture).toBeNull();
  expect(missed.save.chenxi.clearedGuardians).toEqual([7]);
  save.chenxi.job = "研究員";
  expect(
    captureGuardian(save, 7, guardian, "win", () => 0.39)?.capture,
  ).toBeTruthy();
  expect(
    captureGuardian(save, 7, guardian, "win", () => 0.4)?.capture,
  ).toBeNull();
  expect(captureShadowGuardian(save, 4, "loss")).toBeNull();
  expect(captureShadowGuardian(save, 4, "escape")).toBeNull();
  const won = captureShadowGuardian(save, 4, "win")!;
  expect(won.save.chenxi.districts[4]).toEqual({
    ...shadowLand,
    owner: "player",
  });
  expect(won.beast).toMatchObject({ species: "qinglv", level: 9, xp: 12 });
  expect(won.save.chenxi.economy.lots).toEqual({});
  expect(won.save.cash).toBe(save.cash);
});

it("曦樞遭遇及固定收服門檻獨立於研究員與頭目紀錄", () => {
  const save = fixture();
  expect(encounter(save, sequence(0.099, 0.5))).toEqual(
    wildBeastEnemy("xishu", 9, true),
  );
  expect(encounter(save, sequence(0.1, 0.5, 0.5, 0.5)).species).not.toBe(
    "xishu",
  );
  save.chenxi.job = "研究員";
  expect(rollCapture(save, "xishu", 9, () => 0.3).captured).toBe(false);
  const caught = rollCapture(save, "xishu", 9, () => 0.29);
  expect(caught.captured).toBe(true);
  expect(caught.save.campaign).toBe(save.campaign);
  const random = vi.fn(() => 0);
  expect(encounter(caught.save, random).name).toBe("黑幫手下甲");
  expect(random).toHaveBeenCalledTimes(2);
});

it.each([
  [0.19, 0.14, ["battle", "map"]],
  [0.19, 0.15, ["battle"]],
  [0.2, 0.14, ["map"]],
  [0.2, 0.15, []],
] as const)("手動掉落骰 %s / %s", (battleRoll, mapRoll, kinds) => {
  const save = fixture();
  const battle = new Battle(
    save,
    { name: "黑幫手下甲", level: 1, hp: 1, attack: 1, defense: 1, speed: 1 },
    () => 0,
  );
  battle.outcome = "win";
  const reward = settleBattle(
    battle,
    sequence(battleRoll, mapRoll, 0.999, 0.999),
  );
  expect(reward.drops.map(({ kind }) => kind)).toEqual(kinds);
  expect(reward.save.chenxi.party).toHaveLength(save.chenxi.party.length);
  expect(reward.save.chenxi.hand).toHaveLength(
    save.chenxi.hand.length + Number(battleRoll < 0.2),
  );
  expect(reward.save.chenxi.mapHand).toHaveLength(
    save.chenxi.mapHand.length + Number(mapRoll < 0.15),
  );
  battle.automatic = true;
  const random = vi.fn(() => 0);
  expect(settleBattle(battle, random).drops).toEqual([]);
  expect(random).not.toHaveBeenCalled();
});

it("卡片格各半抽戰鬥卡與道具卡", () => {
  expect(drawCardTile(sequence(0.499, 0.999, 0)).kind).toBe("battle");
  expect(drawCardTile(sequence(0.5, 0.999, 0)).kind).toBe("map");
});

const statChanges = {
  1: { intellect: 30 },
  2: { intellect: -25, fitness: -15 },
  3: { charm: 25, morality: 15 },
  4: { intellect: 20 },
} as const;
const cashChanges = {
  5: 9000,
  6: -4000,
  7: 24000,
  8: -6000,
  9: 45000,
} as const;

for (const side of ["player", "shadow"] as const) {
  const isPlayer = side === "player";
  const other = isPlayer ? "shadow" : "player";
  it.each(chenxiLifeEvents)(`${side} $no $title`, (event) => {
    const before = fixture();
    before.boardTile = 47;
    const copy = structuredClone(before);
    const resolved = applyLifeEvent(before, event, side, () => 0)!;
    expect(resolved.event).toBe(event);
    expect(resolved.effects.length).toBeGreaterThan(0);
    expect(before).toEqual(copy);
    const { save } = resolved;
    const { chenxi } = save;
    const ownTile = isPlayer ? 1 : 4;
    const otherTile = isPlayer ? 4 : 1;
    const ownBeast = isPlayer ? chenxi.party[0] : chenxi.economy.lots[4];
    const otherBeast = isPlayer ? chenxi.economy.lots[4] : chenxi.party[0];
    const oldHand = isPlayer
      ? before.chenxi.mapHand
      : before.chenxi.shadow.mapHand;
    const hand = isPlayer ? chenxi.mapHand : chenxi.shadow.mapHand;
    switch (event.no) {
      case 1:
      case 2:
      case 3:
      case 4:
        if (isPlayer) {
          for (const [key, amount] of Object.entries(statChanges[event.no]))
            expect(
              save.stats[key as keyof SaveStats] -
                before.stats[key as keyof SaveStats],
            ).toBe(amount);
          if (event.no === 4) expect(chenxi.shadow.jobLevel).toBe(1);
        } else {
          expect(chenxi.shadow.jobLevel).toBe(event.no === 2 ? 1 : 3);
          expect(save.stats.intellect).toBe(
            before.stats.intellect - (event.no === 4 ? 20 : 0),
          );
        }
        break;
      case 5:
      case 6:
      case 7:
      case 8:
      case 9:
        expect((isPlayer ? save.cash : chenxi.shadow.cash) - 50000).toBe(
          cashChanges[event.no],
        );
        expect(resolved.cashLoss).toBe(
          isPlayer && cashChanges[event.no] < 0
            ? -cashChanges[event.no]
            : undefined,
        );
        break;
      case 10:
      case 11:
      case 12:
      case 13:
        expect(ownBeast.level).toBe(event.no === 11 ? 8 : 10);
        if (event.no === 11) expect(ownBeast.xp).toBe(0);
        if (event.no === 13) expect(otherBeast.level).toBe(8);
        if (isPlayer && event.no !== 11)
          expect(resolved.growth[0].evolutions).toHaveLength(1);
        break;
      case 14:
      case 15:
      case 16:
      case 17:
        expect(stockIds.map((id) => chenxi.stocks.market[id].price)).toEqual(
          stockIds.map((id, index) =>
            Math.round(
              before.chenxi.stocks.market[id].price *
                (event.no === 14
                  ? 1.1
                  : event.no === 15
                    ? 0.9
                    : index
                      ? 1
                      : event.no === 16
                        ? 1.2
                        : 0.8),
            ),
          ),
        );
        break;
      case 18:
      case 19:
      case 20:
      case 21: {
        const up = event.no === 18 || event.no === 21;
        const affected = event.no === 20 ? otherTile : ownTile;
        expect(chenxi.districts[affected]).toMatchObject({
          level: up ? 3 : 1,
          invested: up ? 60000 : 20000,
        });
        if (event.no === 21) expect(chenxi.districts[otherTile].level).toBe(1);
        if (up) expect(chenxi.stocks.market[stockIds[0]].price).toBe(105);
        break;
      }
      case 22:
        expect(chenxi.districts[7]).toEqual({
          owner: side,
          level: 1,
          invested: 20000,
        });
        expect(chenxi.clearedGuardians).toContain(7);
        break;
      case 23:
        expect(chenxi.districts[ownTile]).toBeUndefined();
        expect(chenxi.economy.lots[ownTile]).toBeUndefined();
        break;
      case 24:
        expect(chenxi.districts[ownTile]).toEqual({
          owner: other,
          level: 2,
          invested: 40000,
        });
        expect(chenxi.districts[otherTile]).toEqual({
          owner: side,
          level: 2,
          invested: 40000,
        });
        expect(chenxi.economy.lots).toEqual({});
        break;
      case 25:
        expect(chenxi.districts[1].owner).toBe("shadow");
        break;
      case 26:
        expect(isPlayer ? chenxi.hand.length : hand.length).toBe(2);
        break;
      case 27:
        expect(isPlayer ? chenxi.hand : hand).toEqual([]);
        break;
      case 28:
        expect(hand).toHaveLength(oldHand.length + 1);
        expect(isPlayer ? chenxi.shadow.mapHand : chenxi.hand).toEqual([]);
        break;
      case 29:
        expect(
          isPlayer ? chenxi.lifeEffects.skipTurn : chenxi.shadow.skipTurn,
        ).toBe(true);
        if (!isPlayer) {
          const skipped = shadowTurn(save, [1, 1])!;
          expect(skipped.path).toEqual([47]);
          expect(skipped.save.chenxi.shadow.skipTurn).toBe(false);
        }
        break;
      case 30:
        expect(isPlayer ? save.boardTile : chenxi.shadow.tile).toBe(2);
        expect(hand).toHaveLength(oldHand.length + 1);
        break;
      case 31:
        expect(isPlayer ? save.boardTile : chenxi.shadow.tile).toBe(44);
        expect(hand).toEqual(oldHand);
        break;
      case 32:
        expect(
          isPlayer
            ? chenxi.lifeEffects.doubleSalary
            : chenxi.shadow.doubleSalary,
        ).toBe(true);
        if (isPlayer) {
          const paid = paySalary(save);
          expect(paid.gross).toBe(salary(save) * 2);
          expect(paid.save.chenxi.lifeEffects.doubleSalary).toBe(false);
          const bonus = paySalary(save, salary(save));
          expect(bonus.gross).toBe(salary(save));
          expect(bonus.save.chenxi.lifeEffects.doubleSalary).toBe(true);
        } else {
          const paid = shadowTurn(
            {
              ...save,
              chenxi: {
                ...save.chenxi,
                shadow: { ...save.chenxi.shadow, tile: 0 },
              },
            },
            [1, 1],
            () => 0.7,
          )!;
          const normal = shadowTurn(
            {
              ...before,
              chenxi: {
                ...before.chenxi,
                shadow: { ...before.chenxi.shadow, tile: 0 },
              },
            },
            [1, 1],
            () => 0.7,
          )!;
          expect(paid.save.chenxi.shadow.cash - 50000).toBe(
            2 * (normal.save.chenxi.shadow.cash - 50000),
          );
          expect(paid.save.chenxi.shadow.doubleSalary).toBe(false);
        }
        break;
    }
  });
}

type SaveStats = ReturnType<typeof fixture>["stats"];

it.each(["player", "shadow"] as const)(
  "人生無常無空街區時，%s 領 30,000 元遺產",
  (side) => {
    const before = fixture();
    before.chenxi.districts = Object.fromEntries(
      districtTileIds.map((tile) => [tile, playerLand]),
    );
    const event = chenxiLifeEvents.find(({ no }) => no === 22)!;
    const { save } = applyLifeEvent(before, event, side, () => 0)!;
    expect(save.chenxi.districts).toEqual(before.chenxi.districts);
    expect(save.cash - before.cash).toBe(side === "player" ? 30000 : 0);
    expect(save.chenxi.shadow.cash - before.chenxi.shadow.cash).toBe(
      side === "shadow" ? 30000 : 0,
    );
  },
);

it("重抽一次、護心獅、四維和資金下限、捷徑方向與股票下限", () => {
  const initial = fixture();
  initial.chenxi.economy.lots = {};
  expect(
    drawLifeEvent(initial, "shadow", sequence(0.27, 0, 0, 0)).event.no,
  ).toBe(1);
  expect(
    drawLifeEvent(initial, "shadow", sequence(0.27, 0, 0.27, 0)).nothing,
  ).toBe(true);
  const event = (no: number) =>
    chenxiLifeEvents.find((entry) => entry.no === no)!;
  initial.cash = 100;
  initial.stats.intellect = 9990;
  expect(
    applyLifeEvent(initial, event(1), "player", () => 0)?.save.stats.intellect,
  ).toBe(9999);
  expect(applyLifeEvent(initial, event(6), "player")?.save.cash).toBe(0);
  initial.deity = { id: "guard-lion", remainingTurns: 1 };
  expect(applyLifeEvent(initial, event(6), "player")?.protected).toBe(true);
  expect(
    applyLifeEvent(initial, event(6), "shadow")?.protected,
  ).toBeUndefined();
  initial.deity = null;
  for (const [tile, no, expected] of [
    [12, 30, 15],
    [48, 31, 10],
    [45, 31, 42],
    [0, 31, 45],
    [55, 30, 47],
  ])
    expect(
      applyLifeEvent({ ...initial, boardTile: tile }, event(no), "player")?.save
        .boardTile,
    ).toBe(expected);
  initial.chenxi.stocks.market[stockIds[0]].price = 1;
  expect(
    applyLifeEvent(initial, event(17), "player", () => 0)?.save.chenxi.stocks
      .market[stockIds[0]].price,
  ).toBeGreaterThanOrEqual(1);
});
