import { cardPrices } from "../data/card-grades";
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

const manualOnlyCards = new Set<CardId>(["escape", "swap"]);
const canPlayAlone = ({ id }: HandCard) =>
  id !== "charge" && !manualOnlyCards.has(id);
const damageCards = new Set<CardId>([
  "combo",
  "resonance",
  "spark",
  "blaze",
  "judgment",
]);
const attackBoosts = new Set<CardId>([
  "power",
  "berserk",
  "critical",
  "thunderrush",
]);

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
    if (hand.length === 8) {
      if (restrictions !== normalCardRestrictions || hand.some(canPlayAlone))
        return hand;
      // Leave a loan slot in saves whose collection can only retreat or pass.
      hand.pop();
      break;
    }
  }

  const loanPool = cardIds.filter(
    (id) =>
      !dealt.has(id) &&
      !restrictions[id] &&
      cardPrices[battleCards[id].grade] !== undefined,
  );
  const loans = shuffled(loanPool, random);
  if (
    restrictions === normalCardRestrictions &&
    hand.length === 7 &&
    !hand.some(canPlayAlone)
  ) {
    // A support-only loan could keep both sides alive forever under fixed rolls.
    const combo = loans.indexOf("combo");
    [loans[0], loans[combo]] = [loans[combo], loans[0]];
  }
  for (const id of loans.slice(0, 8 - hand.length))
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
    if (id === "charge") {
      if (wild) return { kind: "invalid", reason: "萬用卡最多 1 張" };
      wild = true;
    } else if (attribute === "雷") supportCount++;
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

// Keep ties in hand order so the timer and automatic battle make the same move.
export function bestSelection(
  hand: readonly HandCard[],
  restrictions = normalCardRestrictions,
): number[] {
  const candidates = hand.flatMap(({ id }, index) =>
    manualOnlyCards.has(id) || restrictions[id] ? [] : [index],
  );
  let best: number[] = [];
  let bestScore = 0;
  function consider(indices: number[]) {
    const selection = evaluateSelection(hand, indices, restrictions);
    if (!("cards" in selection)) return;
    if (selection.kind === "effects" && indices.length !== 1) return;
    const [{ id }] = selection.cards;
    const score =
      selection.kind === "special"
        ? 5
        : selection.kind === "chain"
          ? 4
          : damageCards.has(id)
            ? 3
            : attackBoosts.has(id)
              ? 2
              : 1;
    if (score > bestScore) {
      best = indices;
      bestScore = score;
    }
  }
  for (const [i, first] of candidates.entries()) {
    consider([first]);
    for (let j = i + 1; j < candidates.length; j++) {
      const second = candidates[j];
      consider([first, second]);
      for (const third of candidates.slice(j + 1))
        consider([first, second, third]);
    }
  }
  return best;
}
