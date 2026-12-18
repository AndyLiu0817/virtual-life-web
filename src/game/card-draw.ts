import { battleCards, cardIds, type OwnedCardId } from "../data/battle-cards";
import {
  battleCardTileChance,
  cardDrawWeights,
  drawGraded,
  startCardWeights,
} from "../data/card-grades";
import { mapCards, mapCardIds, type MapCardId } from "../data/map-cards";
import { addBattleCards } from "./battle-deck";
import type { Save } from "./saves";

export type CardDraw =
  { kind: "battle"; id: OwnedCardId } | { kind: "map"; id: MapCardId };
const battlePool = cardIds.map((id) => ({ kind: "battle" as const, id }));
const pool: CardDraw[] = [
  ...battlePool,
  ...mapCardIds.map((id) => ({ kind: "map" as const, id })),
];

export const drawnCard = (card: CardDraw) =>
  card.kind === "battle" ? battleCards[card.id] : mapCards[card.id];

export function drawnCardName(card: CardDraw) {
  const { name, grade } = drawnCard(card);
  return `「${name}」（${grade}）`;
}

const battleDropPool = battlePool.filter((card) => {
  const { grade } = drawnCard(card);
  return grade !== "SS" && grade !== "SSS";
});

export function drawCard(random = Math.random, battleDrop = false): CardDraw {
  const eligible = battleDrop ? battleDropPool : pool;
  return drawGraded(
    eligible,
    (card) => drawnCard(card).grade,
    cardDrawWeights,
    random,
  )!;
}

export function drawCardTile(random = Math.random): CardDraw {
  if (random() >= battleCardTileChance)
    return { kind: "map", id: drawMapCard(random) };
  return drawGraded(
    battlePool,
    (card) => drawnCard(card).grade,
    cardDrawWeights,
    random,
  )!;
}

export function drawMapCard(random = Math.random, atStart = false): MapCardId {
  return drawGraded(
    mapCardIds,
    (id) => mapCards[id].grade,
    atStart ? startCardWeights : cardDrawWeights,
    random,
  )!;
}

export function grantCard(save: Save, card: CardDraw): Save {
  const { chenxi } = save;
  return card.kind === "battle"
    ? { ...save, chenxi: { ...chenxi, ...addBattleCards(chenxi, [card.id]) } }
    : { ...save, chenxi: { ...chenxi, mapHand: [...chenxi.mapHand, card.id] } };
}
