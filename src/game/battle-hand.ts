import {
  battleCards,
  basicAttackIds,
  resonanceIds,
  isResonance,
  type CardId,
} from "../data/battle-cards";
import type { Element } from "../data/beasts";

export type HandCard = { id: CardId; borrowed: boolean };
type MainElement = Exclude<Element, "傳說">;
type CardRestrictions = Readonly<Partial<Record<CardId, string>>>;

export const normalCardRestrictions: CardRestrictions = {
  swap: "魔王戰才能用",
};
export const wildCardHint = "需要搭配同屬性卡";

const manualOnlyCards = new Set<CardId>(["escape", "swap"]);
export const damageCards = new Set<CardId>([
  "combo",
  ...resonanceIds,
  ...basicAttackIds,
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
  random = Math.random,
  restrictions = normalCardRestrictions,
  hasBeast = true,
): HandCard[] {
  const hand: HandCard[] = [];
  const remaining: CardId[] = [];
  let hasCharge = false;
  const canDamage = (id: CardId) =>
    !restrictions[id] && damageCards.has(id) && (hasBeast || !isResonance(id));
  const cards = collection.filter((id): id is CardId =>
    Object.hasOwn(battleCards, id),
  );
  for (const id of shuffled(cards, random)) {
    if (id === "charge" && hasCharge) continue;
    if (hand.length === 8) remaining.push(id);
    else {
      hand.push({ id, borrowed: false });
      if (id === "charge") hasCharge = true;
    }
  }
  if (hand.length && !hand.some(({ id }) => canDamage(id))) {
    const damage = remaining.filter(canDamage);
    if (damage.length) {
      const slot = Math.floor(random() * hand.length);
      hand[slot] = {
        id: damage[Math.floor(random() * damage.length)],
        borrowed: false,
      };
    }
  }
  return hand;
}

export const hasPlayableCard = (
  hand: readonly HandCard[],
  restrictions = normalCardRestrictions,
) => hand.some(({ id }) => id !== "charge" && !restrictions[id]);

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
    if (id === "charge") {
      if (wild) return { kind: "invalid", reason: "萬用卡最多 1 張" };
      wild = true;
    }
  }
  if (wild && cards.length === 1)
    return { kind: "wild-alone", reason: wildCardHint };

  const elements = cards.map(({ id }) => battleCards[id].element);
  if (elements.length === 3 && elements.every((e) => e === elements[0]))
    return { kind: "special", element: elements[0], cards };

  // A wildcard can complete a chain, but cannot change its printed element for a special.
  const main = elements.filter((e) => e !== "雷");
  const pair = main.find((e, i) => wild || main.indexOf(e) !== i);
  return {
    kind: pair ? "chain" : "effects",
    element: pair ?? main[0],
    cards,
  };
}

// Apply buffs before strikes. Mixed damage/effect cards retain their secondary
// effect on a special, while resonance is an independent beast action.
export function cardActions(ids: CardId[], special: boolean) {
  const effects: CardId[] = [];
  const attacks: CardId[] = [];
  for (const id of ids) {
    if (id === "charge") continue;
    if (!damageCards.has(id)) effects.push(id);
    else if (!special || isResonance(id)) attacks.push(id);
    else if (id === "blaze" || id === "judgment") effects.push(id);
  }
  // A pair of attacking cards already supplies its own sequence of hits.
  const chainStrike = attacks.filter((id) => !isResonance(id)).length < 2;
  return { effects, attacks, chainStrike };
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
