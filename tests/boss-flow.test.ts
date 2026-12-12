import { expect, it, vi } from "vitest";
import { BossBattle } from "../src/game/boss-battle";
import {
  announceBoss,
  bossAtTurnStart,
  canReplayChenxi,
  defeatBoss,
  defeatByBoss,
  failBossIfExhausted,
  resolveLegendary,
  restartChenxi,
  saveBossBattle,
  withBoss,
  withOutcome,
} from "../src/game/boss-flow";
import { bossScene, repeatDefeat } from "../src/data/boss-script";
import { chenxiMainline } from "../src/data/chenxi-mainline";
import { finishChenxiTurn, invest } from "../src/game/chenxi";
import { expandScript, scriptVars } from "../src/game/chenxi-story";
import { exportSave, importSave, SAVE_VERSION } from "../src/game/saves";
import { bossFixture, qualifiedBossFixture } from "./boss-fixtures";

it("回合結束鎖定條件，下回合擲骰前才登場；條件改變仍保持就緒", () => {
  const save = qualifiedBossFixture();
  expect(bossAtTurnStart(save)).toBe(false);
  const next = announceBoss(finishChenxiTurn(save));
  expect(next.chenxi.conditionsAnnounced).toBe(true);
  expect(next.turn).toBe(save.turn + 1);
  expect(next.chenxi.boss.phase).toBe("ready");
  expect(
    bossAtTurnStart({ ...next, chenxi: { ...next.chenxi, districts: {} } }),
  ).toBe(true);
  const invested = invest(
    { ...next, cash: 100000 },
    Number(Object.keys(next.chenxi.districts)[0]),
  );
  expect(invested.chenxi.boss.phase).toBe("ready");
});

it("第 59 回結束尚能挑戰，第 60 回結束進失敗流程", () => {
  const save = qualifiedBossFixture();
  expect(bossAtTurnStart(announceBoss({ ...save, turn: 59 }))).toBe(true);
  const tooLate = announceBoss({ ...save, turn: 60 });
  expect(bossAtTurnStart(tooLate)).toBe(false);
  expect(failBossIfExhausted(tooLate).chenxi.boss.phase).toBe("failed");
  expect(failBossIfExhausted(defeatBoss(tooLate)).chenxi.boss.phase).toBe(
    "cleared",
  );
});

it("扣現金並保留戰績與弱點，第五回合再來；社工免扣錢", () => {
  const save = qualifiedBossFixture();
  save.cash = 1019;
  save.chenxi.weaknesses = 2;
  const retreated = defeatByBoss(save);
  expect(retreated.cash).toBe(918);
  expect(retreated.chenxi).toMatchObject({
    boss: { phase: "retreated", nextTurn: 30 },
    weaknesses: 2,
    battles: save.chenxi.battles,
    hp: save.chenxi.hp,
  });
  expect(bossAtTurnStart({ ...retreated, turn: 29 })).toBe(false);
  expect(bossAtTurnStart({ ...retreated, turn: 30 })).toBe(true);
  const finalRematch = defeatByBoss({ ...save, turn: 55 });
  expect(finalRematch.chenxi.boss.nextTurn).toBe(60);
  expect(bossAtTurnStart({ ...finalRematch, turn: 59 })).toBe(true);

  expect(
    bossAtTurnStart({ ...defeatByBoss({ ...save, turn: 56 }), turn: 60 }),
  ).toBe(false);
  expect(
    defeatByBoss({ ...save, chenxi: { ...save.chenxi, job: "社工" } }).cash,
  ).toBe(save.cash);
  expect(repeatDefeat().lines[3]).toEqual({
    who: "追獵者",
    text: "再給你一次。別以為還有很多次",
  });
});

it("魔王重開採用新血量，續戰還原儲存的血量", () => {
  const save = qualifiedBossFixture();
  const battle = new BossBattle(save);
  expect(battle.state.hp.enemy).toEqual({
    lieleng: 84,
    zhangmu: 110,
    body: 194,
  });
  battle.state.hp.enemy.lieleng = 12;
  const persisted = importSave(exportSave(saveBossBattle(save, battle)));
  const resumed = new BossBattle(persisted);
  expect(resumed.state.hp.enemy.lieleng).toBe(12);
});

it("收服判定有明確邊界，已收服可重玩保留，沒有重複收服", () => {
  const ready = defeatBoss(qualifiedBossFixture());
  const missed = resolveLegendary(ready, () => 0.3);
  expect(missed.campaign.legendary).toBe("missed");
  expect(resolveLegendary(missed, () => 0)).toBe(missed);
  const caught = resolveLegendary(
    defeatBoss(restartChenxi(missed)),
    () => 0.29999,
  );
  expect(caught.campaign.legendary).toBe("captured");
  expect(caught.chenxi.economy.beastHouse).toEqual([
    { id: "b2", species: "xishu", level: 15, xp: 0 },
  ]);
  const random = vi.fn(() => 1);
  const replay = resolveLegendary(defeatBoss(restartChenxi(caught)), random);
  expect(random).not.toHaveBeenCalled();
  expect(replay.chenxi.economy.beastHouse).toEqual([
    { ...caught.chenxi.economy.beastHouse[0], id: "b3" },
  ]);
});

it("只有看完結局可以重玩，重來還原快照且保留 campaign", () => {
  const progress = qualifiedBossFixture();
  const save = withOutcome(defeatBoss(progress), "cleared");
  save.campaign.flags.redemptionSeed = true;
  save.cash = 100;
  save.cards = ["臨時"];
  expect(canReplayChenxi(progress)).toBe(false);
  expect(canReplayChenxi(withOutcome(progress, "ordinary"))).toBe(true);
  expect(canReplayChenxi(save)).toBe(true);
  const replay = restartChenxi(save);
  expect(replay).toMatchObject({
    ...save.chenxiStart,
    chenxi: {
      ...save.chenxiStart!.chenxi,
      introSeen: true,
      beastSeq: save.chenxi.beastSeq,
    },
    campaign: save.campaign,
  });
});

it("舊存檔預設、失敗邊界與壞快照可讀，存檔版本維持 1", () => {
  const raw = JSON.parse(exportSave(bossFixture()));
  delete raw.chenxi.boss;
  delete raw.chenxi.result;
  delete raw.campaign;
  raw.chenxi.conditionsAnnounced = true;
  expect(importSave(JSON.stringify(raw))).toMatchObject({
    campaign: { ratings: {}, legendary: null, flags: {} },
    chenxi: { boss: { phase: "ready" }, result: { outcome: null } },
  });
  expect(
    importSave(JSON.stringify({ ...raw, turn: 60 })).chenxi.boss.phase,
  ).toBe("failed");

  const save = withBoss(qualifiedBossFixture(), { phase: "ready" });
  const active = saveBossBattle(save, new BossBattle(save));
  active.chenxi.boss.battle!.beast.species = "失效";
  expect(importSave(exportSave(active)).chenxi.boss).toMatchObject({
    phase: "ready",
    battle: null,
  });
  expect(SAVE_VERSION).toBe(1);
});

it.each([
  [true, true],
  [true, false],
  [false, true],
  [false, false],
])("平凡人生依在世家人與伴侶選句（%s，%s）", (has18th, partnered) => {
  const scene = bossScene(
    "ordinary",
    "ordinaryCommon",
    has18th ? "ordinaryGrandpaGone" : "ordinaryGrandpa",
    partnered ? "ordinaryPartner" : "ordinarySingle",
    "ordinaryEnd",
  );
  const copy = expandScript(scene, {
    ...scriptVars(bossFixture()),
    partner: "測試伴侶",
  })
    .map(({ text }) => text)
    .join("\n");
  expect(copy.includes("圖釘不會再增加")).toBe(has18th);
  expect(copy.includes("你後來常回家")).toBe(!has18th);
  expect(copy.includes("測試伴侶還在")).toBe(partnered);
  expect(copy.includes("那些明信片")).toBe(!partnered);
  expect(chenxiMainline.shadowTrueName).toBe("祁默");
});
