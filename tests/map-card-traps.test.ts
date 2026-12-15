import { expect, test } from "vitest";
import { stockIds, chenxiStocks } from "../src/data/chenxi-stocks";
import { mapCards } from "../src/data/map-cards";
import { trapCosts } from "../src/data/map-card-tuning";
import {
  finishChenxiTurn,
  progress,
  settleRivalToll,
  toll,
} from "../src/game/chenxi";
import { mapCardRestriction, playMapCard } from "../src/game/chenxi-map-cards";
import {
  activateShield,
  cardHand,
  cardStatus,
  opposite,
  setHand,
  thaw,
  type CardSide,
} from "../src/game/map-card-state";
import {
  resolveTrap,
  reverseTrapPath,
  type TrapId,
  type TrapPlay,
} from "../src/game/map-card-traps";
import { shadowTurn } from "../src/game/chenxi-shadow";
import { bossFixture } from "./boss-fixtures";

const random = () => 0.5;
const lot = (owner: CardSide) => ({
  id: "b20",
  species: "qinglv",
  level: 4,
  xp: 0,
  owner,
  invested: 0,
});
const property = (owner: CardSide) => ({
  owner,
  level: 1 as const,
  invested: 20000,
});

function fixture(by: CardSide, id: TrapId) {
  const save = bossFixture();
  save.cash = 60000;
  save.boardTile = 48;
  save.chenxi.jobLevel = 2;
  save.chenxi.history[save.chenxi.job] = 2;
  save.chenxi.shadow = {
    ...save.chenxi.shadow,
    active: true,
    cash: 100000,
    tile: 45,
    jobLevel: 2,
  };
  save.chenxi.districts = { 1: property("player"), 4: property("shadow") };
  save.chenxi.economy.lots = {
    20: lot("player"),
    29: { ...lot("shadow"), id: "b29" },
  };
  return setHand(setHand(save, by, [id, "swiftshoes"]), opposite(by), [
    "swiftshoes",
    "lawyer",
  ]);
}

test("護罩手牌無效，打出後只能擋一次，期間不能疊加", () => {
  const initial = setHand(fixture("shadow", "freeze"), "player", [
    "shield",
    "shield",
  ]);
  const attack = (save: typeof initial) =>
    resolveTrap(save, { id: "freeze" }, { by: "shadow", random });
  const unprotected = attack(initial);
  expect(unprotected.pending).toBeUndefined();
  expect(unprotected.save.chenxi.mapCards.frozen).toBe(true);
  expect(unprotected.save.chenxi.mapHand).toEqual(["shield", "shield"]);

  const active = playMapCard(initial, { id: "shield" });
  expect(active.chenxi.mapHand).toEqual(["shield"]);
  expect(active.chenxi.mapCards).toMatchObject({
    shielded: true,
    usedTurn: active.turn,
  });
  const later = finishChenxiTurn(active);
  expect(mapCardRestriction(later, "shield")).toBe("防護罩已經張開");
  expect(playMapCard(later, { id: "shield" })).toBe(later);
  const blocked = attack(later);
  expect(blocked.save.chenxi.mapCards.shielded).toBe(false);
  expect(blocked.save.chenxi.mapCards.frozen).toBe(false);
  const next = finishChenxiTurn(setHand(blocked.save, "shadow", ["freeze"]));
  expect(attack(next).save.chenxi.mapCards.frozen).toBe(true);
});

for (const by of ["player", "shadow"] as const) {
  const target = opposite(by);
  const cases: TrapPlay[] = [
    { id: "freeze" },
    { id: "snatch" },
    { id: "burn" },
    { id: "closure", target: by === "player" ? 4 : 1 },
    { id: "rentup" },
    { id: "lost" },
    { id: "audit" },
    { id: "poach" },
    { id: "beastaway", target: by === "player" ? 29 : 20 },
    { id: "bearrumor", target: stockIds[0] },
  ];
  test.each(cases)(`${by} $id 被已張開的防護罩擋下`, (play) => {
    const original = fixture(by, play.id);
    const ready = setHand(original, target, [
      "shield",
      ...cardHand(original, target),
    ]);
    const protectedSave = activateShield(ready, target);
    const { save, events, pending } = resolveTrap(protectedSave, play, {
      by,
      random,
    });
    expect(pending).toBeUndefined();
    expect(events.map(({ kind }) => kind)).toEqual(["played", "blocked"]);
    expect(cardStatus(save, target).shielded).toBe(false);
    expect(cardHand(save, target)).toEqual(cardHand(original, target));
  });

  test.each(cases)(`${by} $id 消耗卡、支付代價、只可出一次並結算`, (play) => {
    const original = fixture(by, play.id);
    const { save, events } = resolveTrap(original, play, { by, random });
    const [stat, cash] = trapCosts[mapCards[play.id].grade];
    expect(save).not.toBe(original);
    expect(events.map(({ kind }) => kind)).toEqual(["played", "applied"]);
    expect(cardHand(save, by)).not.toContain(play.id);
    expect(cardStatus(save, by).usedTurn).toBe(save.turn);
    expect(cardStatus(save, target).usedTurn).toBeNull();
    expect(save.chenxi.mapCards.log.at(-1)).toEqual({
      by,
      id: play.id,
      turn: original.turn,
    });
    if (by === "player") {
      const total = (state: typeof save) =>
        Object.values(state.stats).reduce((sum, n) => sum + n, 0);
      expect(total(original) - total(save)).toBe(stat);
    } else
      expect(original.chenxi.shadow.cash - save.chenxi.shadow.cash).toBe(cash);
    expect(
      resolveTrap(setHand(save, by, [play.id]), play, { by, random }).events,
    ).toEqual([]);
    switch (play.id) {
      case "freeze":
        expect(cardStatus(save, target).frozen).toBe(true);
        break;
      case "snatch":
        expect(cardHand(save, by)).toContain("lawyer");
        expect(cardHand(save, target)).toEqual(["swiftshoes"]);
        break;
      case "burn":
        expect(cardHand(save, by)).not.toContain("lawyer");
        expect(cardHand(save, target)).toEqual(["swiftshoes"]);
        break;
      case "closure": {
        const tile = Number(play.target);
        const end = save.turn + 3;
        expect(save.chenxi.mapCards.closed[tile]).toBe(end);
        expect(toll({ ...save, turn: end }, tile)).toBe(0);
        expect(toll({ ...save, turn: end + 1 }, tile)).toBeGreaterThan(0);
        break;
      }
      case "rentup":
        expect(save.chenxi.mapCards.rentUp).toEqual({
          [by]: false,
          [target]: true,
        });
        break;
      case "lost":
        expect(cardStatus(save, target).lost).toBe(true);
        expect(events[1].path).toEqual(
          by === "player" ? [45, 44, 43, 42] : [48, 12, 11, 10],
        );
        expect(save.boardTile).toBe(by === "player" ? 48 : 10);
        break;
      case "audit":
        if (target === "player") expect(save.cash).toBe(54000);
        else expect(save.chenxi.shadow.cash).toBe(90000);
        break;
      case "poach":
        expect(
          target === "shadow"
            ? save.chenxi.shadow.jobLevel
            : save.chenxi.jobLevel,
        ).toBe(1);
        expect(save.chenxi.history).toEqual(original.chenxi.history);
        expect(progress(save)[0]).toEqual(progress(original)[0]);
        break;
      case "beastaway":
        expect(save.chenxi.economy.lots[Number(play.target)]).toBeUndefined();
        expect(
          save.chenxi.economy.beastHouse.some(({ id }) => id === "b20"),
        ).toBe(target === "player");
        break;
      case "bearrumor":
        expect(save.chenxi.stocks.market[stockIds[0]].price).toBe(80);
        break;
    }
  });

  test.each([
    [
      "freeze",
      "對方已經被凍結",
      (s: ReturnType<typeof fixture>) => {
        s.chenxi.mapCards.frozen = s.chenxi.shadow.frozen = true;
      },
    ],
    [
      "burn",
      "對方沒有地圖卡",
      (s: ReturnType<typeof fixture>) =>
        Object.assign(s, setHand(s, target, [])),
    ],
    [
      "snatch",
      "對方沒有地圖卡",
      (s: ReturnType<typeof fixture>) =>
        Object.assign(s, setHand(s, target, [])),
    ],
    [
      "closure",
      "對方沒有街區",
      (s: ReturnType<typeof fixture>) => {
        s.chenxi.districts = {};
      },
    ],
    [
      "rentup",
      "你沒有街區",
      (s: ReturnType<typeof fixture>) => {
        s.chenxi.districts = {};
      },
    ],
    [
      "audit",
      "對方沒有現金",
      (s: ReturnType<typeof fixture>) => {
        if (target === "player") s.cash = 0;
        else s.chenxi.shadow.cash = 0;
      },
    ],
    [
      "poach",
      "對方已經是最低職級",
      (s: ReturnType<typeof fixture>) => {
        s.chenxi.jobLevel = s.chenxi.shadow.jobLevel = 1;
      },
    ],
    [
      "beastaway",
      "對方沒有靈獸格",
      (s: ReturnType<typeof fixture>) => {
        s.chenxi.economy.lots = {};
      },
    ],
    [
      "bearrumor",
      "股市還沒開",
      (s: ReturnType<typeof fixture>) => {
        s.chenxi.story.awakened = false;
      },
    ],
  ] as const)(`${by} %s 無法使用時保留存檔`, (id, reason, invalidate) => {
    const save = fixture(by, id);
    invalidate(save);
    if (by === "player" && id !== "freeze")
      expect(mapCardRestriction(save, id)).toBe(reason);
    expect(resolveTrap(save, { id }, { by, random }).save).toBe(save);
  });
}

test("迷路的岔口、捷徑、匯合與起點倒退路徑", () => {
  const save = bossFixture();
  expect(reverseTrapPath(save, 12)).toEqual([12, 11, 10, 9]);
  expect(reverseTrapPath(save, 55)).toEqual([55, 54, 53, 52]);
  expect(reverseTrapPath(save, 49)).toEqual([49, 48, 12, 11]);
  expect(reverseTrapPath(save, 45)).toEqual([45, 44, 43, 42]);
  expect(reverseTrapPath(save, 1)).toEqual([1, 0, 47, 46]);
});

test("免疫只擋效果，影休息時不移動，仍會推進回合", () => {
  const save = fixture("player", "freeze");
  save.chenxi.shadow.frozen = true;
  const rest = shadowTurn(save, [6, 6], random)!;
  expect(rest.path).toEqual([45]);
  expect(rest.rested).toBe(true);
  expect(rest.save.chenxi.shadow.freezeImmuneUntil).toBe(save.turn + 1);
  const next = finishChenxiTurn(rest.save);
  expect(
    resolveTrap(next, { id: "freeze" }, { by: "player", random }).events.at(-1),
  ).toMatchObject({ kind: "fizzled", notice: "對方剛解凍，免疫凍結" });
  expect(thaw(save, "player").chenxi.mapCards.freezeImmuneUntil).toBe(
    save.turn + 1,
  );
});

test("漲房租與壟斷相乘，只消耗一次並保留另一方向", () => {
  const save = fixture("shadow", "rentup");
  save.chenxi.districts = Object.fromEntries(
    [1, 4, 7].map((tile) => [tile, property("shadow")]),
  );
  save.chenxi.mapCards.rentUp = { player: true, shadow: true };
  save.chenxi.mapCards.closed[1] = save.turn;
  expect(settleRivalToll(save, 1).save.chenxi.mapCards.rentUp.player).toBe(
    true,
  );
  const first = settleRivalToll(save, 4);
  expect(first.amount).toBe(16000);
  expect(first.save.chenxi.mapCards.rentUp).toEqual({
    player: false,
    shadow: true,
  });
  expect(settleRivalToll(first.save, 4).amount).toBe(8000);
});

test("挖角四成失敗、查稅上限及利空股價下限", () => {
  const play = (id: TrapId, target?: TrapPlay["target"]) => {
    const save = fixture("player", id);
    save.chenxi.shadow.cash = 250000;
    save.chenxi.stocks.market[stockIds[0]].price = 11;
    return resolveTrap(
      save,
      { id, target },
      { by: "player", random: () => 0.39 },
    );
  };
  expect(play("poach").events.at(-1)?.notice).toBe("「挖角」失敗了。");
  expect(play("audit").save.chenxi.shadow.cash).toBe(230000);
  expect(
    play("bearrumor", stockIds[0]).save.chenxi.stocks.market[stockIds[0]].price,
  ).toBe(chenxiStocks.priceFloor);
});
