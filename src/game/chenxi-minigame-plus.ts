import { chenxiPlusTuning } from "../data/chenxi-plus-tuning";
import { chenxiMoney } from "../data/chenxi-story";
import type { Tier } from "./chenxi-commute";
import type { Save } from "./saves";

const rules = chenxiPlusTuning.minigame;

export function streakBonusRate(streak: number) {
  if (streak <= 1) return 0;
  return Math.min(rules.streakBonusMax, (streak - 1) * rules.streakBonusPer);
}

export function canStakeMinigame(save: Save) {
  return save.cash >= rules.stakeCash;
}

export function takeMinigameStake(save: Save): Save {
  if (!canStakeMinigame(save)) return save;
  return { ...save, cash: save.cash - rules.stakeCash };
}

export function minigamePlusCopy(save: Save) {
  const streak = save.chenxi.gameStreak ?? 0;
  const nextBonus = Math.round(streakBonusRate(streak + 1) * 100);
  return {
    streak,
    stakeCash: rules.stakeCash,
    canStake: canStakeMinigame(save),
    streakText:
      streak > 0
        ? `連續 S 級：${streak}・下次再拿 S 級，現金獎勵 +${nextBonus}%`
        : "連續 S 級：0・連續拿到 S 級可累積獎勵",
    stakeText: `加碼挑戰：押 ${chenxiMoney(rules.stakeCash)}。S 級成功獎勵加倍，失敗失去押金`,
  };
}

export function applyMinigamePlus(
  opening: Save,
  settled: Save,
  tier: Tier,
  stake: boolean,
) {
  const success = tier === rules.successTier;
  const streak = success ? (opening.chenxi.gameStreak ?? 0) + 1 : 0;
  const rewardCash =
    settled.cash - opening.cash + (stake ? rules.stakeCash : 0);
  const rewardFitness = settled.stats.fitness - opening.stats.fitness;
  let cash = settled.cash;
  let fitness = settled.stats.fitness;
  const notes: string[] = [];

  if (stake) {
    notes.push(
      success
        ? `加碼成功，押金 ${chenxiMoney(rules.stakeCash)} 已退回`
        : `加碼失敗，失去押金 ${chenxiMoney(rules.stakeCash)}`,
    );
    if (success) {
      cash += rules.stakeCash + rewardCash * (rules.rewardMultiplier - 1);
      fitness += rewardFitness * (rules.rewardMultiplier - 1);
      notes.push("加碼獎勵加倍");
    }
  }

  const bonusRate = streakBonusRate(streak);
  if (success && bonusRate > 0 && rewardCash > 0) {
    const bonus = Math.round(
      rewardCash * (stake && success ? rules.rewardMultiplier : 1) * bonusRate,
    );
    cash += bonus;
    notes.push(`連勝獎勵 ＋${chenxiMoney(bonus)}`);
  }

  if (success) notes.push(`連續 S 級：${streak}`);
  else if ((opening.chenxi.gameStreak ?? 0) > 0) notes.push("連續 S 級中斷");

  return {
    notes,
    save: {
      ...settled,
      cash,
      stats: { ...settled.stats, fitness },
      chenxi: { ...settled.chenxi, gameStreak: streak },
    },
  };
}
