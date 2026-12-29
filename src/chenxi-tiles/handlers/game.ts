import { playEffect } from "../../audio";
import { drawnCardName } from "../../game/card-draw";
import {
  cityMinigameIds,
  type CityMinigameId,
} from "../../data/chenxi-city-minigames";
import { chenxiMoney } from "../../data/chenxi-story";
import { settleCommute, type Tier } from "../../game/chenxi-commute";
import { pickCityMinigame } from "../../game/chenxi-city-minigames/core";
import { playCommute } from "../commute-view";
import type { ChenxiTileContext, ChenxiTileHandler } from "../registry";
import { recordMinigameTier } from "../../game/chenxi-quests";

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
  const { gender, chenxi } = getSave();
  function settle({ tier }: { tier: Tier }) {
    const { save, cash, fitness, card } = settleCommute(
      getSave(),
      tier,
      random,
    );
    const recorded = recordMinigameTier(save, tier);
    commit({
      ...recorded,
      chenxi: { ...recorded.chenxi, lastGame: id },
    });
    const rewards = [];
    if (cash) rewards.push(`現金 ＋${chenxiMoney(cash)}`);
    if (fitness) rewards.push(`體能 ＋${fitness}`);
    if (card) {
      playEffect("card_draw");
      rewards.push(`獲得${drawnCardName(card)}`);
    }
    return rewards.length ? rewards : ["沒有獎勵"];
  }

  if (id === "commute")
    await playCommute(app, settle, random, gender, chenxi.job);
  else {
    const { playCityMinigame } = await import("../city-minigame-view");
    await playCityMinigame(app, id, settle, random);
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
