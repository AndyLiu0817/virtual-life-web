import {
  battleCards,
  cardIds,
  isCardId,
  type CardId,
} from "../data/battle-cards";
import type { Element } from "../data/beasts";

export type HandCard = { id: CardId; borrowed: boolean };
type MainElement = Exclude<Element, "雷" | "傳說">;
type CardRestrictions = Readonly<Partial<Record<CardId, string>>>;

export const normalCardRestrictions: CardRestrictions = {
  swap: "魔王戰才能用",
};
export const wildCardHint = "需要搭配同屬性卡";

function shuffled<T>(items: T[], random: () => number) {
  const result = [...items];
  for (let last = result.length - 1; last > 0; last--) {
    const next = Math.floor(random() * (last + 1));
    [result[last], result[next]] = [result[next], result[last]];
  }
  return result;
}

export function dealHand(
  collection: readonly string[],
  random: () => number,
  restrictions = normalCardRestrictions,
): HandCard[] {
  const hand: HandCard[] = [];
  const dealt = new Set<CardId>();
  for (const id of shuffled(collection.filter(isCardId), random)) {
    if (id === "charge" && dealt.has(id)) continue;
    hand.push({ id, borrowed: false });
    dealt.add(id);
    if (hand.length === 8) return hand;
  }

  const loanPool = cardIds.filter(
    (id) =>
      !dealt.has(id) && !restrictions[id] && battleCards[id].rarity !== "傳說",
  );
  for (const id of shuffled(loanPool, random).slice(0, 8 - hand.length))
    hand.push({ id, borrowed: true });
  return hand;
}

type Selection =
  | { kind: "empty" | "wild-alone"; reason: string }
  | { kind: "invalid"; reason: string }
  | {
      kind: "effects" | "chain" | "special";
      element?: MainElement;
      cards: HandCard[];
    };

export function evaluateSelection(
  hand: readonly HandCard[],
  indices: readonly number[],
  restrictions = normalCardRestrictions,
): Selection {
  if (!indices.length) return { kind: "empty", reason: "" };
  if (indices.length > 3) return { kind: "invalid", reason: "已選滿 3 張" };
  if (new Set(indices).size !== indices.length)
    return { kind: "invalid", reason: "不能重複選同一張卡" };

  const cards: HandCard[] = [];
  let element: MainElement | undefined;
  let mainCount = 0;
  let supportCount = 0;
  let wild = false;
  for (const index of indices) {
    const card = hand[index];
    if (!card) return { kind: "invalid", reason: "手牌中沒有這張卡" };
    const { id } = card;
    const reason = restrictions[id];
    if (reason) return { kind: "invalid", reason };
    if (id === "escape" && indices.length > 1)
      return { kind: "invalid", reason: "逃脫只能單獨出牌" };
    cards.push(card);
    const attribute = battleCards[id].element;
    if (id === "charge") wild = true;
    else if (attribute === "雷") supportCount++;
    else {
      if (element && element !== attribute)
        return { kind: "invalid", reason: `已選${element}屬性，不能混搭` };
      element = attribute;
      mainCount++;
    }
  }

  if (wild) {
    if (cards.length === 1) return { kind: "wild-alone", reason: wildCardHint };
    if (element) mainCount++;
    else supportCount++;
  }
  if (supportCount > 2) return { kind: "invalid", reason: "雷輔助最多 2 張" };
  return {
    kind: mainCount === 3 ? "special" : mainCount === 2 ? "chain" : "effects",
    element,
    cards,
  };
}
