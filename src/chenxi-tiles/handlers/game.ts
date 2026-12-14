import { playEffect } from "../../audio";
import { drawnCardName } from "../../game/card-draw";
import { chenxiMoney } from "../../data/chenxi-story";
import { settleCommute } from "../../game/chenxi-commute";
import { playCommute } from "../commute-view";
import type { ChenxiTileContext, ChenxiTileHandler } from "../registry";

export const chenxiMinigames = [
  async ({ app, getSave, commit }: ChenxiTileContext, random: () => number) => {
    const { gender, chenxi } = getSave();
    await playCommute(
      app,
      ({ tier }) => {
        const { save, cash, fitness, card } = settleCommute(
          getSave(),
          tier,
          random,
        );
        commit(save);
        const rewards = [];
        if (cash) rewards.push(`現金 ＋${chenxiMoney(cash)}`);
        if (fitness) rewards.push(`體能 ＋${fitness}`);
        if (card) {
          playEffect("card_draw");
          rewards.push(`獲得${drawnCardName(card)}`);
        }
        return rewards.length ? rewards : ["沒有獎勵"];
      },
      random,
      gender,
      chenxi.job,
    );
  },
];

export async function playGame(
  context: ChenxiTileContext,
  random = Math.random,
) {
  const game = chenxiMinigames[Math.floor(random() * chenxiMinigames.length)];
  await game(context, random);
}

export default { kind: "game", play: playGame } satisfies ChenxiTileHandler;
