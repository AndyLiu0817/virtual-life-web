import { basicAttackIds, battleCards, isCardId } from "../data/battle-cards";
import { battleTuning } from "../data/battle-tuning";
import { cardGrades } from "../data/card-grades";
import type { Save } from "./saves";

export const starterBattleDeck = [
  "spark",
  "critical",
  "resonance_fire",
  "spring",
  "spring",
  "resonance_water",
  "initiative",
  "dodge",
  "resonance",
  "rockskin",
  "rockskin",
  "resonance_earth",
  "seal",
  "seal",
  "resonance_thunder",
] as const;

type CardStorage = Pick<Save["chenxi"], "hand" | "cardBox">;
export const ownedBattleCards = ({ hand, cardBox }: CardStorage) => [
  ...hand,
  ...cardBox,
];

export function addBattleCards(
  { hand, cardBox }: CardStorage,
  ids: readonly string[],
) {
  const added = ids.filter(isCardId);
  const space = Math.max(0, battleTuning.deckSize - hand.length);
  return {
    hand: [...hand, ...added.slice(0, space)],
    cardBox: [...cardBox, ...added.slice(space)],
  };
}

export function migrateBattleDeck(storage: CardStorage, grantStarter: boolean) {
  let { hand, cardBox } = storage;
  if (hand.length > battleTuning.deckSize) {
    const ranked = hand
      .filter(isCardId)
      .sort(
        (a, b) =>
          cardGrades.indexOf(battleCards[b].grade) -
          cardGrades.indexOf(battleCards[a].grade),
      );
    hand = ranked.slice(0, battleTuning.deckSize);
    cardBox = [...cardBox, ...ranked.slice(battleTuning.deckSize)];
  }
  if (!grantStarter) return { hand, cardBox };
  const owned = ownedBattleCards({ hand, cardBox });
  const missing = starterBattleDeck.filter((id) => {
    const index = owned.indexOf(id);
    if (index === -1) return true;
    owned.splice(index, 1);
    return false;
  });
  return addBattleCards({ hand, cardBox }, missing);
}

export function fillBattleDeck(chosen: readonly string[]) {
  const hand = chosen.filter(isCardId);
  const missing = Math.max(0, battleTuning.deckSize - hand.length);
  return [
    ...hand,
    ...Array.from(
      { length: missing },
      (_, i) => basicAttackIds[i % basicAttackIds.length],
    ),
  ];
}

export function editBattleDeck(
  save: Save,
  deck: CardStorage,
  battleActive = false,
): Save {
  if (
    save.stage !== "chenxi" ||
    battleActive ||
    save.chenxi.boss.battle ||
    deck.hand.length > battleTuning.deckSize
  )
    return save;
  const before = ownedBattleCards(save.chenxi).sort();
  const after = ownedBattleCards(deck).sort();
  if (
    before.length !== after.length ||
    after.some((id, i) => !isCardId(id) || id !== before[i])
  )
    return save;
  return {
    ...save,
    chenxi: {
      ...save.chenxi,
      hand: [...deck.hand],
      cardBox: [...deck.cardBox],
    },
  };
}
