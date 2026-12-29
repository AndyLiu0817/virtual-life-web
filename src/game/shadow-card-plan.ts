import {
  mapCardPrices,
  drawGraded,
  shopCardWeights,
} from "../data/card-grades";
import { chenxiBoard } from "../data/chenxi-board";
import { mapCards, mapCardIds } from "../data/map-cards";
import {
  shouldEquipShadowShield,
  shadowTrapRules,
  stockHoldings,
} from "../data/map-card-ai";
import { mapCardTuning as tuning, trapCosts } from "../data/map-card-tuning";
import { rivalPersonality } from "./chenxi-rival";
import { directions, rollDice, walkStep } from "./board";
import { reverseChenxiStep } from "./chenxi-map-cards";
import { trapRestriction, type TrapPlay } from "./map-card-traps";
import type { Save } from "./saves";

export type ShadowMove = {
  kind: "move";
  id: "fixeddice" | "twinroll" | "swiftshoes" | "backtrack";
  dice: number[];
  steps: number;
  cost: 0;
};
export type ShadowCardPlan =
  | ({ kind: "trap"; cost: number } & TrapPlay)
  | { kind: "defense"; id: "shield"; cost: 0 }
  | ShadowMove;
type GoodDistrict = (save: Save, tile: number, cash: number) => boolean;

function wealth(save: Save, side: "player" | "shadow") {
  const cash = side === "player" ? save.cash : save.chenxi.shadow.cash;
  return (
    cash +
    stockHoldings(save, side) +
    Object.values(save.chenxi.districts).reduce(
      (sum, property) =>
        sum + (property.owner === side ? property.invested : 0),
      0,
    )
  );
}

export function planShadowCard(
  save: Save,
  random: () => number,
  goodDistrict: GoodDistrict,
  getDice = () => rollDice(2, random),
): ShadowCardPlan | null {
  const { story, shadow } = save.chenxi;
  if (
    !shadow.active ||
    shadow.frozen ||
    shadow.usedTurn === save.turn ||
    !shadow.mapHand.length
  )
    return null;
  if (shouldEquipShadowShield(save))
    return { kind: "defense", id: "shield", cost: 0 };
  const hand = shadow.mapHand;
  const playerWealth = wealth(save, "player");
  const shadowWealth = wealth(save, "shadow");
  const config = tuning.shadow;
  const style = rivalPersonality(save);
  if (
    story.awakened &&
    playerWealth >= shadowWealth * config.wealthFloor &&
    (shadow.lastTrapTurn === null ||
      save.turn - shadow.lastTrapTurn > style.trapCooldown) &&
    shadowTrapRules.some(({ id }) => hand.includes(id)) &&
    random() <
      (playerWealth > shadowWealth
        ? style.trapChanceBehind
        : style.trapChanceAhead)
  ) {
    for (const { id, when, target } of shadowTrapRules) {
      const cost = trapCosts[mapCards[id].grade][1];
      if (
        hand.includes(id) &&
        shadow.cash >= cost &&
        !trapRestriction(save, id, "shadow") &&
        when(save)
      )
        return { kind: "trap", id, target: target?.(save), cost };
    }
  }
  const good = (steps: number, reverse = false) => {
    let walker = {
      ...save,
      boardTile: shadow.tile,
      previousTile: shadow.previousTile,
      nextTile: null,
      cash: shadow.cash,
    } as Save;
    for (; steps > 0; steps--) {
      if (walker.boardTile === 12) return false;
      if (reverse) walker = reverseChenxiStep(walker, steps).save;
      else {
        if (directions(chenxiBoard, walker).length !== 1) return false;
        walker = walkStep(chenxiBoard, walker, steps).save;
      }
    }
    return goodDistrict(save, walker.boardTile, walker.cash);
  };
  const move = (
    id: ShadowMove["id"],
    dice: number[],
    steps: number,
  ): ShadowMove => ({ kind: "move", id, dice, steps, cost: 0 });
  if (hand.includes("fixeddice")) {
    for (let n = config.minFixedSteps; n <= config.maxFixedSteps; n++)
      if (good(n)) return move("fixeddice", [], n);
  }
  if (
    !hand.some(
      (id) => id === "twinroll" || id === "swiftshoes" || id === "backtrack",
    )
  )
    return null;
  const dice = getDice();
  const total = (values: number[]) => values.reduce((sum, n) => sum + n, 0);
  const steps = total(dice);
  if (hand.includes("twinroll")) {
    const second = rollDice(2, random);
    if (good(steps)) return move("twinroll", dice, steps);
    if (good(total(second))) return move("twinroll", second, total(second));
  }
  if (good(steps)) return null;
  if (hand.includes("swiftshoes") && good(steps + config.shoeSteps))
    return move("swiftshoes", dice, steps + config.shoeSteps);
  if (hand.includes("backtrack") && good(steps, true))
    return move("backtrack", dice, steps);
  return null;
}

export function shopForShadow(save: Save, random: () => number) {
  const { shadow } = save.chenxi;
  if (shadow.cash <= rivalPersonality(save).shopThreshold) return null;
  const id = drawGraded(
    mapCardIds,
    (card) => mapCards[card].grade,
    { ...shopCardWeights, A: 0 },
    random,
  );
  return id ? { id, price: mapCardPrices[mapCards[id].grade]! } : null;
}
