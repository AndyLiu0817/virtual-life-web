// @vitest-environment happy-dom
import { expect, test, vi } from "vitest";
import {
  askPayment,
  insureBattle,
  insureCashEvent,
} from "../src/chenxi-tiles/map-card-turn";
import { Battle, settleBattle } from "../src/game/battle";
import { defeatByBoss } from "../src/game/boss-flow";
import { rivalToll, settleRivalToll } from "../src/game/chenxi";
import { applyLifeEvent } from "../src/game/chenxi-life-events";
import { chenxiLifeEvents } from "../src/data/chenxi-life-events";

import { completeShadowBuyout, shadowTurn } from "../src/game/chenxi-shadow";
import { deityTurnEffect } from "../src/game/deities";
import { drawEvent } from "../src/game/events";
import { answerTrap, resolveTrap } from "../src/game/map-card-traps";
import { playMapCard } from "../src/game/chenxi-map-cards";
import { activateShield, defendPayment } from "../src/game/map-card-state";
import { buyProduct, recoveryStock } from "../src/game/chenxi-shop";
import { bossFixture } from "./boss-fixtures";

const zero = () => 0;
const use = async () => 0;
const decline = async () => 1;
const property = (owner: string) => ({
  owner,
  level: 1 as const,
  invested: 20000,
});
const lot = (owner: string) => ({
  owner,
  id: "b20",
  species: "qinglv",
  level: 4,
  xp: 0,
  invested: 0,
});
function saveWith(mapHand: string[], shadowHand: string[] = []) {
  const save = bossFixture();
  save.chenxi.mapHand = mapHand;
  save.chenxi.shadow = {
    ...save.chenxi.shadow,
    active: true,
    cash: 100000,
    tile: 2,
    mapHand: shadowHand,
  };
  save.cash = 40000;
  return save;
}

test("先反彈、再由已張開的護罩擋下攻擊；彈回不能再次反彈", () => {
  const initial = saveWith(
    ["shield", "mirror"],
    ["freeze", "mirror", "shield"],
  );
  const equipped = activateShield(
    playMapCard(initial, { id: "shield" }),
    "shadow",
  );
  const save = { ...equipped, turn: equipped.turn + 1 };
  const incoming = resolveTrap(
    save,
    { id: "freeze" },
    { by: "shadow", random: zero },
  );
  expect(incoming.pending?.card).toBe("mirror");
  const reflected = answerTrap(incoming.save, incoming.pending!, true, zero);
  expect(reflected.events.map(({ kind }) => kind)).toEqual([
    "reflected",
    "blocked",
  ]);
  expect(reflected.save.chenxi.shadow).toMatchObject({
    mapHand: ["mirror"],
    shielded: false,
    cash: 90000,
  });
  expect(reflected.save.chenxi.mapCards.shielded).toBe(true);
  const accepted = answerTrap(incoming.save, incoming.pending!, false, zero);
  expect(accepted.pending).toBeUndefined();
  expect(accepted.events.at(-1)?.kind).toBe("blocked");
  expect(accepted.save.chenxi.mapHand).toEqual(["mirror"]);
  expect(accepted.save.chenxi.mapCards).toMatchObject({
    shielded: false,
    frozen: false,
  });
});

test("反彈停業令與靈獸出走會改選自己的目標，沒目標則落空", () => {
  const save = saveWith(["closure", "beastaway"], ["mirror"]);
  save.chenxi.districts = {
    1: property("player"),
    4: property("shadow"),
    7: property("player"),
  };
  save.chenxi.economy.lots = { 4: lot("shadow") };
  const close = resolveTrap(
    save,
    { id: "closure", target: 4 },
    { by: "player", random: () => 0.9 },
  );
  expect(close.save.chenxi.mapCards.closed).toEqual({ 7: save.turn + 3 });
  const away = resolveTrap(
    save,
    { id: "beastaway", target: 4 },
    { by: "player", random: zero },
  );
  expect(away.events.at(-1)?.notice).toBe("效果落空");
  save.chenxi.economy.lots[1] = { ...lot("player"), id: "b29" };
  const bounced = resolveTrap(
    save,
    { id: "beastaway", target: 4 },
    { by: "player", random: zero },
  );
  expect(bounced.save.chenxi.economy.beastHouse).toContainEqual(
    expect.objectContaining({ id: "b29" }),
  );
});

test("免付令不付過路費也沒有分紅，保險單先於抵債", async () => {
  const save = saveWith(["waiver", "insurance"]);
  save.cash = 2500;
  save.chenxi.districts = { 4: property("shadow"), 1: property("player") };
  const charge = rivalToll(save, 4);
  const waived = await askPayment(use, charge.save, charge.amount, "waiver");
  expect(
    settleRivalToll(waived.save, 4, undefined, waived.amount),
  ).toMatchObject({ amount: 0, dividend: 0, ownerIncome: 0 });
  const insured = await askPayment(use, charge.save, charge.amount);
  expect(
    settleRivalToll(insured.save, 4, undefined, insured.amount),
  ).toMatchObject({
    amount: 2000,
    soldTiles: [],
    stockSales: [],
    save: { cash: 500, chenxi: { mapHand: ["waiver"] } },
  });
  expect(settleRivalToll(save, 4).soldTiles).toEqual([1]);
  expect(
    defendPayment(saveWith([], ["waiver"]), "shadow", 9999, "waiver").used,
  ).toBe(false);
  expect(
    defendPayment(saveWith([], ["waiver"]), "shadow", 10000, "waiver").amount,
  ).toBe(0);
  expect(
    defendPayment(saveWith([], ["insurance"]), "shadow", 10001, "insurance")
      .amount,
  ).toBe(5001);
});

test("查稅只問一次保險單，承受則保留卡片", () => {
  const save = saveWith(["insurance", "insurance"], ["audit"]);
  save.cash = 40010;
  const incoming = resolveTrap(
    save,
    { id: "audit" },
    { by: "shadow", random: zero },
  );
  expect(incoming.pending?.amount).toBe(4001);
  expect(incoming.pending?.card).toBe("insurance");
  const result = answerTrap(incoming.save, incoming.pending!, true);
  expect(result.pending).toBeUndefined();
  expect(result.save.cash).toBe(38009);
  expect(result.save.chenxi.mapHand).toEqual(["insurance"]);
  expect(answerTrap(incoming.save, incoming.pending!, false).save.cash).toBe(
    36009,
  );
});

test("影強制收購街區可詢問，擋下時保留過路費及駐守靈獸", () => {
  const save = saveWith(["lawyer", "beastcharm"]);
  save.chenxi.districts = { 4: property("player") };
  save.chenxi.economy.lots[4] = lot("player");
  save.chenxi.shadow.tile = 2;
  const result = shadowTurn(save, [1, 1], zero, { askBuyout: true })!;
  expect(result.pending?.card).toBe("lawyer");
  expect(result.save.cash).toBeGreaterThan(save.cash);
  const blocked = completeShadowBuyout(result.save, result.pending!, true);
  expect(blocked.save.cash).toBe(result.save.cash);
  expect(blocked.save.chenxi.mapHand).toEqual(["beastcharm"]);
  expect(blocked.save.chenxi.economy.lots[4]).toEqual(lot("player"));
  const bought = completeShadowBuyout(result.save, result.pending!, false);
  expect(bought.buyout?.price).toBeGreaterThan(0);
  expect(bought.save.chenxi.mapHand).toEqual(["lawyer", "beastcharm"]);
  expect(bought.save.chenxi.economy.lots[4]).toMatchObject({
    owner: "shadow",
    invested: 5200,
  });
  expect(bought.save.chenxi.economy.beastHouse).toContainEqual(
    expect.objectContaining({ id: lot("player").id }),
  );
});

test("靈獸護符擋一次靈獸出走，也可保留卡片讓駐守靈獸回家", () => {
  const save = saveWith(["beastcharm"], ["beastaway"]);
  save.chenxi.districts[4] = property("player");
  save.chenxi.economy.lots[4] = lot("player");
  const incoming = resolveTrap(
    save,
    { id: "beastaway", target: 4 },
    { by: "shadow", random: zero },
  );
  expect(incoming.pending?.card).toBe("beastcharm");
  const blocked = answerTrap(incoming.save, incoming.pending!, true, zero);
  expect(blocked.events.at(-1)?.kind).toBe("blocked");
  expect(blocked.save.chenxi.economy.lots[4]).toEqual(lot("player"));
  expect(blocked.save.chenxi.mapHand).toEqual([]);
  const allowed = answerTrap(incoming.save, incoming.pending!, false, zero);
  expect(allowed.save.chenxi.mapHand).toEqual(["beastcharm"]);
  expect(allowed.save.chenxi.economy.lots[4]).toBeUndefined();
});

/*
現金損失盤點
- 晨曦市與校園的壞事現金、空袋客、頭目退場、一般／守護者／主線／影戰敗，由下方事件測試共用的結算入口覆蓋。
- 街區及駐守過路費、查稅在上面的各自測試。
- 薪水抵償的是已按減免後金額列入的過路費債務，結算薪水時不再詢問。
- 股價下跌、通勤和校園小遊戲只改股價、分數或正獎勵，無現金扣款。
- 道具、奉獻、約會、婚禮、加蓋、置產、股票與收購均為主動支出。
*/
test("晨曦市／校園事件、神祇與頭目扣款共用保險，拒絕或主動消費保留卡", async () => {
  const save = saveWith(["insurance", "insurance"]);
  const event = applyLifeEvent(
    save,
    chenxiLifeEvents.find(({ no }) => no === 6)!,
    "player",
    zero,
  )!;
  const nonCash = applyLifeEvent(
    save,
    chenxiLifeEvents.find(({ no }) => no === 2)!,
    "player",
    zero,
  )!;
  expect(nonCash.cashLoss).toBeUndefined();
  expect(nonCash.save.chenxi.mapHand).toEqual(save.chenxi.mapHand);
  expect(
    applyLifeEvent(save, event.event, "shadow", zero)?.cashLoss,
  ).toBeUndefined();
  expect(event.cashLoss).toBeGreaterThan(0);
  const school = Array.from({ length: 20 }, (_, i) => {
    const random = [0.99, 0.99, i / 20, 0];
    return drawEvent({ ...save, stage: "junior" }, () => random.shift() ?? 0);
  }).find(({ cashLoss }) => cashLoss)!;
  expect(school.cashLoss).toBeGreaterThan(0);
  const deity = deityTurnEffect(
    { ...save, deity: { id: "empty-bag", remainingTurns: 3 } },
    zero,
  );
  const boss = defeatByBoss(save);
  for (const [after, loss] of [
    [event.save, event.cashLoss!],
    [school.save, school.cashLoss!],
    [deity.save, deity.cashLoss!],
    [boss, save.cash - boss.cash],
  ] as const) {
    const prompt = vi.fn(use);
    const insured = await insureCashEvent(prompt, save, after, loss);
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(insured.save.cash).toBe(save.cash - Math.ceil(loss / 2));
    expect(insured.save.chenxi.mapHand).toEqual(["insurance"]);
    expect((await insureCashEvent(decline, save, after, loss)).save).toBe(
      after,
    );
  }
  const product = recoveryStock[0];
  expect(buyProduct(save, product).chenxi.mapHand).toEqual(save.chenxi.mapHand);
});

test("戰敗的保險單調整戰果金額，並保留其他結算", async () => {
  const save = saveWith(["insurance"]);
  const battle = new Battle(save);
  battle.outcome = "loss";
  const result = settleBattle(battle, zero);
  expect(result.penalty).toBeGreaterThan(0);
  const defended = await insureBattle(use, save, result);
  expect(defended.penalty).toBe(Math.ceil(result.penalty / 2));
  expect(defended.save.cash).toBe(save.cash - defended.penalty);
  expect(defended.save.chenxi.battles).toEqual(result.save.chenxi.battles);
});
