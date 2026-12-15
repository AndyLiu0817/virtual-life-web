import { askPayment, cardBanner, defenseSound } from "../map-card-turn";
import { consumeCard } from "../../game/map-card-state";
import { beastLabel } from "../../game/beast-party";
import { showBeastGrowth } from "../../beast-evolution";
import { creditRival } from "../../game/chenxi-shadow";
import { playEffect } from "../../audio";
import { beastStats, isBeastId } from "../../data/beasts";
import { chenxiLot } from "../../data/chenxi-economy";
import { districtOwnerName, onRivalPaid } from "../../game/chenxi";
import {
  buyOutLot,
  grantDebugBeasts,
  investInLotWithGrowth,
  lotBuyoutPrice,
  lotToll,
  lotValue,
  payLotToll,
  placeableBeasts,
  placeBeast,
  recallBeast,
} from "../../game/chenxi-lots";
import { cityChoice, money } from "../dialog";
import type { ChenxiTileHandler } from "../registry";

export default {
  kind: "lot",
  async play({ app, tile, getSave, commit, prompt }) {
    const save = getSave();
    const lot = save.chenxi.economy.lots[tile];
    if (!lot) {
      let choices = placeableBeasts(save);
      if (!choices.length) {
        const debug =
          new URLSearchParams(location.search).get("debug") === "chenxi";
        const result = await prompt(
          "空地",
          "靈獸之家目前沒有可以放置的靈獸。收服靈獸之後，就能把牠放在這塊空地上。",
          debug ? ["確定", "（除錯）領取 2 隻備用靈獸"] : undefined,
        );
        if (!debug || result !== 1) return;
        commit(grantDebugBeasts(getSave()));
        choices = placeableBeasts(getSave());
        if (!choices.length) return;
      }
      if (
        (await prompt(
          "空地",
          "可以從靈獸之家選一隻靈獸放置。",
          ["放置靈獸", "先不要"],
          "decline",
        )) !== 0
      )
        return;
      const selected = await cityChoice(
        app,
        "選擇放置的靈獸",
        "放置後，對手經過時會支付過路費。",
        [
          ...choices.map((beast) => ({
            label: `${beastLabel(getSave(), beast)} Lv${beast.level}・${beast.info.element}`,
          })),
          { label: "先不要" },
        ],
      );
      const beast = choices[selected];
      if (beast) commit(placeBeast(getSave(), tile, beast.id));
      return;
    }
    const name = isBeastId(lot.species)
      ? beastStats(lot.species, lot.level).name
      : "靈獸";
    const details = `${name} Lv${lot.level}・身價 ${money(lotValue(lot))}`;
    if (lot.owner === "player") {
      const reason =
        lot.level >= chenxiLot.levelCap
          ? "已達等級上限"
          : save.cash < chenxiLot.investCost
            ? "現金不足"
            : "";
      const selected = await cityChoice(app, "你的靈獸格", details, [
        {
          label: `投資 ${money(chenxiLot.investCost)}${reason ? `（${reason}）` : ""}`,
          disabled: !!reason,
        },
        { label: "收回" },
        { label: "先不要" },
      ]);
      if (selected === 0) {
        const investment = investInLotWithGrowth(getSave(), tile);
        if (investment) {
          commit(investment.save);
          if (investment.beastLevelUp.evolutions.length)
            await prompt("投資成功", `已投資 ${money(chenxiLot.investCost)}。`);
          await showBeastGrowth(
            app,
            investment.save,
            investment.beastLevelUp,
            "lot",
          );
        }
      }
      if (selected === 1) commit(recallBeast(getSave(), tile));
      return;
    }
    const toll = lotToll(lot);
    const price = lotBuyoutPrice(lot);
    const short = save.cash < toll + price;
    const selected = await cityChoice(
      app,
      `${districtOwnerName(lot.owner)}的靈獸格`,
      `${details}\n過路費 ${money(toll)}`,
      [
        { label: "只付過路費" },
        {
          label: `付費收購 ${money(price)}${short ? "（現金不足）" : ""}`,
          disabled: short,
        },
      ],
      true,
    );
    const insurance = await askPayment(prompt, getSave(), toll);
    const paid = payLotToll(insurance.save, tile, insurance.amount);
    if (!paid) return;
    const canBuy = selected === 1 && paid.save.cash >= price;
    const blocked =
      canBuy &&
      paid.owner === "shadow" &&
      paid.save.chenxi.shadow.mapHand.includes("beastcharm");
    if (blocked) paid.save = consumeCard(paid.save, "shadow", "beastcharm");
    const bought = canBuy ? buyOutLot(paid.save, tile, blocked) : null;
    const settled = creditRival(
      bought?.save ?? paid.save,
      paid.owner,
      paid.price,
    );
    commit(bought ? creditRival(settled, bought.owner, bought.price) : settled);
    onRivalPaid(paid.owner, paid.price);
    if (bought) onRivalPaid(bought.owner, bought.price);
    playEffect("loss");
    if (blocked) {
      defenseSound("beastcharm");
      await cardBanner(app, "影使用了「靈獸護符」，擋下了收買", "beastcharm");
    }
    if (paid.sold || paid.debtAdded) {
      const lines = [];
      if (paid.sold) lines.push(`已賣掉 ${paid.sold} 塊街區抵過路費。`);
      if (paid.debtAdded)
        lines.push(`還欠 ${money(paid.debtAdded)}，之後的薪水會先扣。`);
      await prompt("過路費結算", lines.join("\n"));
    }
  },
} satisfies ChenxiTileHandler;
