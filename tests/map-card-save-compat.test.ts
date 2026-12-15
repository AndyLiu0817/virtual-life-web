import { expect, test } from "vitest";
import { restartChenxi, withOutcome } from "../src/game/boss-flow";
import { enterChenxi, finishChenxiTurn } from "../src/game/chenxi";
import { mapCardsDefaults } from "../src/game/map-card-schema";
import { exportSave, importSave, SAVE_VERSION } from "../src/game/saves";
import { bossFixture } from "./boss-fixtures";

test("PR-A 存檔補預設欄位，移除未知卡片與過期或非法街區", () => {
  const city = bossFixture();
  const old = JSON.parse(exportSave(city));
  old.chenxi.mapCards = { armed: { id: "swiftshoes" }, usedTurn: old.turn };
  old.chenxi.shadow = { ...old.chenxi.shadow, mapHand: ["shield", "unknown"] };
  delete old.chenxi.shadow.frozen;
  delete old.chenxi.shadow.freezeImmuneUntil;
  delete old.chenxi.shadow.lastTrapTurn;
  const save = importSave(JSON.stringify(old));
  expect(SAVE_VERSION).toBe(1);
  expect(save.chenxi.mapCards).toEqual({
    ...mapCardsDefaults(),
    armed: { id: "swiftshoes" },
    usedTurn: old.turn,
  });
  expect(save.chenxi.shadow).toMatchObject({
    mapHand: ["shield"],
    frozen: false,
    freezeImmuneUntil: null,
    lastTrapTurn: null,
  });
  save.chenxi.mapCards.closed = {
    1: save.turn,
    2: save.turn + 3,
    4: save.turn - 1,
    7: save.turn + 3,
  };
  expect(importSave(exportSave(save)).chenxi.mapCards.closed).toEqual({
    1: save.turn,
    7: save.turn + 3,
  });
});

test("回合推進保留持續狀態，離開、重新進入或重來時清除", () => {
  const save = bossFixture();
  Object.assign(save.chenxi.mapCards, {
    frozen: true,
    lost: true,
    rentUp: { player: true, shadow: true },
    closed: { 1: save.turn + 3 },
    usedTurn: save.turn,
    armed: { id: "swiftshoes" },
    extraRoll: true,
    deityTurn: save.turn,
  });
  save.chenxi.shadow.frozen = true;
  expect(finishChenxiTurn(save).chenxi.mapCards).toEqual({
    ...save.chenxi.mapCards,
    armed: null,
    extraRoll: false,
  });
  for (const current of [
    withOutcome(save, "cleared"),
    restartChenxi(save),
    enterChenxi({ ...save, stage: "graduated" }),
  ]) {
    expect(current.chenxi.mapCards).toEqual(mapCardsDefaults());
    expect(current.chenxi.shadow.frozen).toBe(false);
  }
});
