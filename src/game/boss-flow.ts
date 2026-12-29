import { isCardId } from "../data/battle-cards";
import { shadowDefaults } from "./chenxi-shadow-schema";
import { mapCardsDefaults } from "./map-card-schema";
import { grantBeast, ownedBeasts } from "./beast-party";
import { battleTuning } from "../data/battle-tuning";
import { bossTuning } from "../data/boss-tuning";
import { chenxiBoard } from "../data/chenxi-board";
import type { BossBattle } from "./boss-battle";
import { bossDefaults, resultDefaults } from "./boss-schema";
import { canRollChenxi, enterChenxi, progress } from "./chenxi";
import { holdsJob } from "./chenxi-perks";
import {
  applyNgPlus,
  chenxiTurnLimit,
  ngPlusCosmetics,
  type ChenxiReplayOptions,
} from "./chenxi-ngplus";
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
            nextTurn <= chenxiTurnLimit(save) &&
            save.turn >= Math.min(nextTurn, chenxiTurnLimit(save) - 1)))))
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
    {
      ...save,
      chenxi: { ...save.chenxi, hand: battle.collection.filter(isCardId) },
    },
    {
      battle: {
        ...structuredClone(battle.state),
        fillerCounts: battle.fillerCounts,
      },
    },
  );
}

export function defeatByBoss(save: Save) {
  const penalty = holdsJob(save, "社工")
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

function restoreLegendary(
  save: Save,
  previous?: { level: number; xp: number },
) {
  if (ownedBeasts(save).some(({ beast }) => beast.species === "xishu"))
    return save;
  return grantBeast(
    save,
    "xishu",
    previous?.level ?? bossTuning.legendary.level,
    previous?.xp,
  ).save;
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
  return {
    ...save,
    chenxi: {
      ...save.chenxi,
      mapCards: mapCardsDefaults(),
      shadow: {
        ...save.chenxi.shadow,
        shielded: false,
        frozen: false,
        lost: false,
        freezeImmuneUntil: null,
        usedTurn: null,
        lastTrapTurn: null,
      },
      result: { outcome },
    },
  };
}

export const canReplayChenxi = (save: Save | null) =>
  save?.stage === "chenxi" && save.chenxi.result.outcome !== null;

export function restartChenxi(
  save: Save,
  options: ChenxiReplayOptions = {},
): Save {
  const { campaign, stageSnapshots } = save;
  const fallback = () =>
    enterChenxi({
      ...save,
      stage: "graduated",
      chenxi: { ...save.chenxi, mapHand: [] },
    });
  const start = save.chenxiStart ?? fallback().chenxiStart!;
  const next: Save = applyNgPlus(
    {
      ...structuredClone(start),
      chenxiStart: start,
      tutorial: save.tutorial,
      stageSnapshots,
      campaign,
      chenxi: {
        ...structuredClone(start.chenxi),
        introSeen: true,
        mapCards: mapCardsDefaults(),
        shadow: shadowDefaults(),
        beastSeq: Math.max(start.chenxi.beastSeq, save.chenxi.beastSeq),
        boss: bossDefaults(),
        result: resultDefaults(),
        gameStreak: 0,
        ngPlus: null,
      },
    },
    save,
    options,
  );
  if (campaign.legendary !== "captured") return next;
  const previous = ownedBeasts(save).find(
    ({ beast }) => beast.species === "xishu",
  );
  return restoreLegendary(next, previous?.beast);
}

export function grantNgPlusCosmetics(save: Save, collectionJobs = 0): Save {
  const gained = ngPlusCosmetics(save, collectionJobs);
  if (!gained.length) return save;
  return {
    ...save,
    campaign: {
      ...save.campaign,
      cosmetics: [...new Set([...(save.campaign.cosmetics ?? []), ...gained])],
    },
  };
}
