import { playEffect } from "../audio";
import { removeFailedCardImage } from "../battle-card-face";
import { mapCards, type MapCardId } from "../data/map-cards";
import { mapCardTuning } from "../data/map-card-tuning";
import { chenxiMoney } from "../data/chenxi-story";
import {
  cardHand,
  consumeCard,
  defendPayment,
  insuredAmount,
  opposite,
  setCardStatus,
  type CardSide,
} from "../game/map-card-state";
import { answerTrap, resolveTrap, type TrapPlay } from "../game/map-card-traps";
import type { Save } from "../game/saves";
import { mapCardThumbnail } from "../map-card-face";
import { playBeastAway, playMirror } from "../map-card-fx";
import { mapStatusPawn, mapStatusTile } from "./map-status";

export type DefensePrompt = (
  title: string,
  detail?: string,
  choices?: string[],
  cancel?: "block",
) => Promise<number>;

const shieldPeeks = new WeakMap<Element, (ms: number) => void>();

export function bindShieldPeek(board: Element, peek: (ms: number) => void) {
  shieldPeeks.set(board, peek);
}

export async function cardBanner(
  app: HTMLElement,
  text: string,
  id?: MapCardId,
) {
  const banner = document.createElement("div");
  banner.className = "map-card-banner";
  banner.setAttribute("role", "status");
  banner.addEventListener("error", removeFailedCardImage, true);
  if (id) banner.innerHTML = mapCardThumbnail(id);
  const line = document.createElement("span");
  line.textContent = text;
  banner.append(line);
  const board = app.querySelector(".board-map") ?? app;
  board.append(banner);
  // The shadow's defense turn raises the shield before announcing it here.
  if (id === "shield") shieldPeeks.get(board)?.(mapCardTuning.shieldPeekMs);
  await pause(mapCardTuning.bannerMs);
  banner.remove();
}

const pause = (ms: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export function defenseSound(card: MapCardId) {
  playEffect(card === "mirror" ? "card_reflect" : "card_block");
  if (card === "lawyer" || card === "waiver") playEffect("card_stamp");
}

export function askDefense(
  prompt: DefensePrompt,
  card: MapCardId,
  detail = "",
) {
  return prompt(
    `要使用「${mapCards[card].name}」嗎？`,
    detail,
    ["使用", "承受"],
    "block",
  ).then((choice) => choice === 0);
}

export async function askPayment(
  prompt: DefensePrompt,
  save: Save,
  amount: number,
  card: "waiver" | "insurance" = "insurance",
) {
  if (!amount || !cardHand(save, "player").includes(card))
    return { save, amount, used: false };
  const detail =
    card === "insurance"
      ? `這次損失 ${chenxiMoney(amount)}，使用後只付 ${chenxiMoney(insuredAmount(amount))}。`
      : `這次過路費 ${chenxiMoney(amount)}。`;
  const result = defendPayment(
    save,
    "player",
    amount,
    card,
    await askDefense(prompt, card, detail),
  );
  if (result.used) defenseSound(card);
  return result;
}

export async function insureCashEvent(
  prompt: DefensePrompt,
  before: Save,
  after: Save,
  loss: number,
) {
  const defense = await askPayment(prompt, before, loss);
  if (!defense.used) return { save: after, amount: loss };
  const cash = Math.max(0, before.cash - defense.amount);
  return {
    amount: defense.amount,
    save: { ...consumeCard(after, "player", "insurance"), cash },
  };
}

export type BattleSettlement = ReturnType<
  typeof import("../game/battle").settleBattle
>;

export function insureBattle(
  prompt: DefensePrompt,
  before: Save,
  result: BattleSettlement,
): BattleSettlement | Promise<BattleSettlement> {
  if (!result.penalty || !cardHand(before, "player").includes("insurance"))
    return result;
  return insureCashEvent(prompt, before, result.save, result.penalty).then(
    ({ save, amount }) => ({ ...result, save, penalty: amount }),
  );
}

type TrapControls = {
  app: HTMLElement;
  getSave(): Save;
  update(save: Save): void;
  prompt: DefensePrompt;
  animateStep(from: number, to: number): Promise<void>;
  animateRival?(from: number, to: number): Promise<void>;
  pulseMapShield?(side: CardSide): void;
  follow(active: boolean): void;
};

export function bindMapCardTurn({
  app,
  getSave,
  update,
  prompt,
  animateStep,
  animateRival,
  pulseMapShield,
  follow,
}: TrapControls) {
  return async (play: TrapPlay, by: CardSide) => {
    const name = mapCards[play.id].name;
    if (by === "shadow") await cardBanner(app, `影使用了「${name}」`, play.id);
    let result = resolveTrap(getSave(), play, { by });
    if (!result.events.length) return false;
    const notice = app.querySelector("#notice");
    for (;;) {
      for (const event of result.events) {
        const pawn = mapStatusPawn(app, event.side);
        const id = event.play.id;
        if (event.kind === "played") playEffect("card_trap");
        if (event.kind === "blocked") {
          defenseSound("shield");
          pulseMapShield?.(event.side);
          if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
            await pause(mapCardTuning.shieldImpactMs);
          if (event.notice && by === "shadow") {
            update(result.save);
            await cardBanner(app, event.notice, id);
          }
        }
        if (event.kind === "reflected") {
          defenseSound("mirror");
          if (pawn) {
            const other = mapStatusPawn(app, opposite(event.side));
            const x = pawn.getScreenCTM()?.e ?? 0;
            const otherX = other?.getScreenCTM()?.e ?? x;
            const same = getSave().boardTile === getSave().chenxi.shadow.tile;
            const effect = playMirror(
              pawn,
              same || otherX >= x ? "right" : "left",
              { card: id },
            );
            await pause(
              matchMedia("(prefers-reduced-motion: reduce)").matches
                ? 600
                : 1200,
            );
            effect.stop();
          }
          if (event.notice) await cardBanner(app, event.notice, id);
        }
        if (event.kind === "insured") defenseSound("insurance");
        if (event.kind === "applied") {
          if (id === "freeze") playEffect("card_freeze");
          if (id === "closure") playEffect("card_stamp");
          if (event.drawn) playEffect("card_draw");
          if (id === "beastaway") {
            const tile = mapStatusTile(app, "lot", Number(event.play.target));
            if (tile)
              await playBeastAway(tile, {
                beastArt: tile.querySelector(".lot-badge") ?? undefined,
              }).done;
            if (by === "shadow") await cardBanner(app, "靈獸離開了", id);
          }
          if (event.path) {
            update(setCardStatus(getSave(), event.side, { lost: true }));
            if (event.side === "player") follow(true);
            try {
              const animate =
                event.side === "player" ? animateStep : animateRival;
              for (let i = 1; i < event.path.length; i++) {
                if (event.side === "player")
                  update({
                    ...getSave(),
                    boardTile: event.path[i],
                    previousTile: null,
                    nextTile: null,
                  });
                await animate?.(event.path[i - 1], event.path[i]);
              }
            } finally {
              if (event.side === "player") follow(false);
            }
          }
        }
        if (notice && event.notice) notice.textContent = event.notice;
      }
      update(result.save);
      const pending = result.pending;
      if (!pending) return true;
      const amount = pending.amount ?? 0;
      const detail =
        pending.card === "insurance"
          ? `這次損失 ${chenxiMoney(amount)}，使用後只付 ${chenxiMoney(insuredAmount(amount))}。`
          : `「${name}」`;
      result = answerTrap(
        result.save,
        pending,
        await askDefense(prompt, pending.card, detail),
      );
    }
  };
}
