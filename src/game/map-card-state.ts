import type { MapCardId } from "../data/map-cards";
import { mapCardTuning as tuning } from "../data/map-card-tuning";
import type { Save } from "./saves";

export type CardSide = "player" | "shadow";
export const opposite = (side: CardSide): CardSide =>
  side === "player" ? "shadow" : "player";
export const cardHand = (save: Save, side: CardSide) =>
  side === "player" ? save.chenxi.mapHand : save.chenxi.shadow.mapHand;
export const cardStatus = (save: Save, side: CardSide) =>
  side === "player" ? save.chenxi.mapCards : save.chenxi.shadow;
export const sideCash = (save: Save, side: CardSide) =>
  side === "player" ? save.cash : save.chenxi.shadow.cash;

export function setCardStatus(
  save: Save,
  side: CardSide,
  change: Partial<
    Pick<
      Save["chenxi"]["shadow"],
      | "shielded"
      | "frozen"
      | "lost"
      | "freezeImmuneUntil"
      | "usedTurn"
      | "lastTrapTurn"
    >
  >,
): Save {
  const key = side === "player" ? "mapCards" : "shadow";
  return {
    ...save,
    chenxi: { ...save.chenxi, [key]: { ...save.chenxi[key], ...change } },
  };
}

export function setMapCards(
  save: Save,
  change: Partial<Save["chenxi"]["mapCards"]>,
): Save {
  return {
    ...save,
    chenxi: {
      ...save.chenxi,
      mapCards: { ...save.chenxi.mapCards, ...change },
    },
  };
}

export function setHand(save: Save, side: CardSide, mapHand: string[]): Save {
  const { chenxi } = save;
  return {
    ...save,
    chenxi:
      side === "player"
        ? { ...chenxi, mapHand }
        : { ...chenxi, shadow: { ...chenxi.shadow, mapHand } },
  };
}

export function consumeCard(save: Save, side: CardSide, id: MapCardId) {
  const hand = cardHand(save, side);
  const i = hand.indexOf(id);
  return i < 0
    ? save
    : setHand(
        save,
        side,
        hand.filter((_, index) => index !== i),
      );
}

export function logCard(save: Save, by: CardSide, id: MapCardId) {
  const { log } = save.chenxi.mapCards;
  return setMapCards(save, {
    log: [...log, { by, id, turn: save.turn }].slice(-tuning.logLimit),
  });
}

export function activateShield(save: Save, side: CardSide) {
  const { frozen, shielded, usedTurn } = cardStatus(save, side);
  if (
    frozen ||
    shielded ||
    usedTurn === save.turn ||
    !cardHand(save, side).includes("shield") ||
    (side === "shadow" && !save.chenxi.shadow.active) ||
    (side === "player" &&
      (save.chenxi.mapCards.armed || save.chenxi.mapCards.extraRoll))
  )
    return save;
  return logCard(
    setCardStatus(consumeCard(save, side, "shield"), side, {
      shielded: true,
      usedTurn: save.turn,
    }),
    side,
    "shield",
  );
}

export const closedDistrict = (save: Save, tile: number) =>
  (save.chenxi.mapCards.closed[tile] ?? -1) >= save.turn;

export const freezeImmune = (save: Save, side: CardSide) =>
  (cardStatus(save, side).freezeImmuneUntil ?? -1) >= save.turn;

export const thaw = (save: Save, side: CardSide) =>
  setCardStatus(save, side, {
    frozen: false,
    freezeImmuneUntil: save.turn + tuning.freezeImmunity,
  });

export const insuredAmount = (amount: number) =>
  Math.ceil(amount * tuning.insuranceFraction);

export function defendPayment(
  save: Save,
  side: CardSide,
  amount: number,
  card: "waiver" | "insurance",
  use = side === "shadow" && amount >= tuning.shadow.defenseThreshold,
) {
  return use && amount > 0 && cardHand(save, side).includes(card)
    ? {
        save: consumeCard(save, side, card),
        amount: card === "waiver" ? 0 : insuredAmount(amount),
        used: true,
      }
    : { save, amount, used: false };
}

export function districtCharge(
  save: Save,
  tile: number,
  payer: CardSide,
  amount: number,
) {
  if (!amount || closedDistrict(save, tile)) return { save, amount: 0 };
  if (!save.chenxi.mapCards.rentUp[payer]) return { save, amount };
  return {
    save: setMapCards(save, {
      rentUp: { ...save.chenxi.mapCards.rentUp, [payer]: false },
    }),
    amount: amount * tuning.rentMultiplier,
  };
}
