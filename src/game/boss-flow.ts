import { battleTuning } from "../data/battle-tuning";
import { bossTuning } from "../data/boss-tuning";
import { chenxiBoard } from "../data/chenxi-board";
import type { BossBattle } from "./boss-battle";
import { bossDefaults, resultDefaults } from "./boss-schema";
import { canRollChenxi, enterChenxi, progress } from "./chenxi";
import type { Save } from "./saves";

export function withBoss(
  save: Save,
  boss: Partial<Save["chenxi"]["boss"]>,
): Save {
  return {
    ...save,
    chenxi: { ...save.chenxi, boss: { ...save.chenxi.boss, ...boss } },
  };
}

export function announceBoss(save: Save) {
  if (
    save.chenxi.boss.phase !== "locked" ||
    !progress(save).every(({ value, target }) => value >= target)
  )
    return save;
  return withBoss(
    { ...save, chenxi: { ...save.chenxi, conditionsAnnounced: true } },
    { phase: "ready" },
  );
}

export function bossAtTurnStart(save: Save) {
  const { phase, battle, nextTurn } = save.chenxi.boss;
  return (
    phase !== "cleared" &&
    phase !== "failed" &&
    (!!battle ||
      (canRollChenxi(save) &&
        (phase === "ready" ||
          (phase === "retreated" &&
            nextTurn !== null &&
            nextTurn <= chenxiBoard.turns &&
            save.turn >= Math.min(nextTurn, chenxiBoard.turns - 1)))))
  );
}

export function failBossIfExhausted(save: Save) {
  const { phase, battle } = save.chenxi.boss;
  return phase !== "cleared" && !battle && !canRollChenxi(save)
    ? withBoss(save, { phase: "failed" })
    : save;
}

export function saveBossBattle(save: Save, battle: BossBattle) {
  return withBoss(
    { ...save, chenxi: { ...save.chenxi, hand: [...battle.collection] } },
    {
      battle: structuredClone(battle.state),
    },
  );
}

export function defeatByBoss(save: Save) {
  const penalty =
    save.chenxi.job === "社工"
      ? 0
      : Math.floor(save.cash * battleTuning.defeatCash);
  return withBoss(
    { ...save, cash: save.cash - penalty },
    {
      phase: "retreated",
      battle: null,
      nextTurn: save.turn + bossTuning.retryTurns,
    },
  );
}

export function defeatBoss(save: Save) {
  const { flags } = save.campaign;
  return withBoss(
    {
      ...save,
      campaign: {
        ...save.campaign,
        flags: {
          ...flags,
          ...(save.chenxi.shadow.wavered ? { redemptionSeed: true } : {}),
          ...(save.chenxi.story.gangChoice === "join"
            ? { darkSeed: true }
            : {}),
        },
      },
    },
    { phase: "cleared", nextTurn: null, battle: null },
  );
}

function restoreLegendary(save: Save) {
  const { economy, beast } = save.chenxi;
  if (
    beast?.species === "xishu" ||
    economy.beastHouse.some(({ species }) => species === "xishu") ||
    Object.values(economy.lots).some(
      ({ owner, species }) => owner === "player" && species === "xishu",
    )
  )
    return save;
  return {
    ...save,
    chenxi: {
      ...save.chenxi,
      economy: {
        ...economy,
        beastHouse: [
          ...economy.beastHouse,
          { species: "xishu", level: bossTuning.legendary.level, xp: 0 },
        ],
      },
    },
  };
}

export function resolveLegendary(save: Save, random = Math.random) {
  if (save.chenxi.boss.captureResolved) return save;
  const captured =
    save.campaign.legendary === "captured" ||
    random() < bossTuning.legendary.captureRate;
  const next = captured ? restoreLegendary(save) : save;
  return withBoss(
    {
      ...next,
      campaign: {
        ...next.campaign,
        legendary: captured ? "captured" : "missed",
      },
    },
    { captureResolved: true },
  );
}

export function withOutcome(
  save: Save,
  outcome: NonNullable<Save["chenxi"]["result"]["outcome"]>,
) {
  return { ...save, chenxi: { ...save.chenxi, result: { outcome } } };
}

export const canReplayChenxi = (save: Save | null) =>
  save?.stage === "chenxi" && save.chenxi.result.outcome !== null;

export function restartChenxi(save: Save): Save {
  const { campaign, stageSnapshots } = save;
  const fallback = () => enterChenxi({ ...save, stage: "graduated" });
  const start = save.chenxiStart ?? fallback().chenxiStart!;
  const next: Save = {
    ...structuredClone(start),
    chenxiStart: start,
    stageSnapshots,
    campaign,
    chenxi: {
      ...structuredClone(start.chenxi),
      introSeen: true,
      boss: bossDefaults(),
      result: resultDefaults(),
    },
  };
  if (campaign.legendary !== "captured") return next;
  const restored = restoreLegendary(next);
  const previous = [
    ...(save.chenxi.beast ? [save.chenxi.beast] : []),
    ...save.chenxi.economy.beastHouse,
    ...Object.values(save.chenxi.economy.lots).filter(
      ({ owner }) => owner === "player",
    ),
  ].find(({ species }) => species === "xishu");
  if (previous)
    restored.chenxi.economy.beastHouse = restored.chenxi.economy.beastHouse.map(
      (beast) =>
        beast.species === "xishu"
          ? { species: "xishu", level: previous.level, xp: previous.xp }
          : beast,
    );
  return restored;
}
