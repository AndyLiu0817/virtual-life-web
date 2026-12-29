import { playEffect } from "../../audio";
import { drawnCardName } from "../../game/card-draw";
import {
  cityMinigameIds,
  type CityMinigameId,
} from "../../data/chenxi-city-minigames";
import { chenxiMoney } from "../../data/chenxi-story";
import { settleCommute, type Tier } from "../../game/chenxi-commute";
import {
  applyMinigamePlus,
  takeMinigameStake,
} from "../../game/chenxi-minigame-plus";
import { pickCityMinigame } from "../../game/chenxi-city-minigames/core";
import { playCommute } from "../commute-view";
import type { ChenxiTileContext, ChenxiTileHandler } from "../registry";
import { recordMinigameTier } from "../../game/chenxi-quests";
import type { Save } from "../../game/saves";

export const chenxiMinigames = cityMinigameIds;

export async function playCityGame(
  id: CityMinigameId,
  {
    app,
    getSave,
    commit,
  }: Pick<ChenxiTileContext, "app" | "getSave" | "commit">,
  random = Math.random,
) {
  const opening = getSave();
  const { gender, chenxi } = opening;
  let stake = false;
  const begin = (useStake: boolean) => {
    const next = useStake ? takeMinigameStake(getSave()) : getSave();
    stake = next !== getSave();
    if (stake) commit(next);
  };
  function settle({ tier }: { tier: Tier }) {
    const current = getSave();
    const { save, cash, fitness, card } = settleCommute(current, tier, random);
    const plus = applyMinigamePlus(opening, save, tier, stake);
    const recorded = recordMinigameTier(plus.save, tier);
    commit({
      ...recorded,
      chenxi: { ...recorded.chenxi, lastGame: id },
    });
    const rewards = [];
    const totalCash = plus.save.cash - opening.cash;
    if (cash) rewards.push(`現金 ＋${chenxiMoney(cash)}`);
    if (fitness) rewards.push(`體能 ＋${fitness}`);
    if (card) {
      playEffect("card_draw");
      rewards.push(`獲得${drawnCardName(card)}`);
    }
    rewards.push(...plus.notes);
    if (stake || plus.notes.length)
      rewards.push(
        totalCash >= 0
          ? `本局現金變化 ＋${chenxiMoney(totalCash)}`
          : `本局現金變化 −${chenxiMoney(-totalCash)}`,
      );
    return rewards.length ? rewards : ["沒有獎勵"];
  }

  const plus = opening as Save;
  if (id === "commute")
    await playCommute(app, settle, random, gender, chenxi.job, {
      save: plus,
      begin,
    });
  else {
    const { playCityMinigame } = await import("../city-minigame-view");
    await playCityMinigame(app, id, settle, random, { save: plus, begin });
  }
}

export async function playGame(
  context: ChenxiTileContext,
  random = Math.random,
) {
  await playCityGame(
    pickCityMinigame(context.getSave().chenxi.lastGame, random),
    context,
    random,
  );
}

export default { kind: "game", play: playGame } satisfies ChenxiTileHandler;
