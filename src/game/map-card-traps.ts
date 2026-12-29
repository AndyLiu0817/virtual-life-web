import { stockIds, type StockId } from "../data/chenxi-stocks";
import { mapCards, isMapCardId, type MapCardId } from "../data/map-cards";
import { mapCardTuning as tuning, trapCosts } from "../data/map-card-tuning";
import { releaseStation, stationedBeast } from "./chenxi-stations";
import { reverseChenxiStep } from "./chenxi-map-cards";
import { movePrice } from "./chenxi-stocks";
import { changeValue, pick, randomStat } from "./deities";
import {
  cardHand,
  cardStatus,
  consumeCard,
  defendPayment,
  freezeImmune,
  logCard,
  opposite,
  setCardStatus,
  setHand,
  setMapCards,
  sideCash,
  type CardSide,
} from "./map-card-state";
import { trapEffectRate } from "./job-map-skills";
import type { Save } from "./saves";

export type TrapId = {
  [Id in MapCardId]: (typeof mapCards)[Id]["category"] extends "陷害"
    ? Id
    : never;
}[MapCardId];
export type TrapPlay = { id: TrapId; target?: number | StockId };
type Defense = "mirror" | "insurance" | "beastcharm";
type DefenseChoice = "ask" | "use" | "decline";
type PendingTrap = {
  play: TrapPlay;
  by: CardSide;
  reflected: boolean;
  card: Defense;
  amount?: number;
};
export type TrapEvent = {
  kind: "played" | "blocked" | "reflected" | "applied" | "fizzled" | "insured";
  play: TrapPlay;
  side: CardSide;
  notice?: string;
  path?: number[];
  drawn?: MapCardId;
};
type TrapResult = { save: Save; events: TrapEvent[]; pending?: PendingTrap };

export const isTrap = (id: MapCardId): id is TrapId =>
  mapCards[id].category === "陷害";

export const ownedTiles = (
  tiles: Record<string, { owner: string }>,
  side: CardSide,
) =>
  Object.keys(tiles)
    .filter((tile) => tiles[tile].owner === side)
    .map(Number);

export function trapTargets(
  save: Save,
  id: TrapId,
  target: CardSide,
): (number | StockId)[] {
  if (id === "closure") return ownedTiles(save.chenxi.districts, target);
  if (id === "beastaway")
    return ownedTiles(save.chenxi.economy.lots, target).filter((tile) =>
      stationedBeast(save, tile),
    );
  if (id === "bearrumor" && save.chenxi.story.awakened) return [...stockIds];
  return [];
}

const needsTarget = (id: TrapId) =>
  id === "closure" || id === "beastaway" || id === "bearrumor";
export const auditAmount = (save: Save, side: CardSide) =>
  Math.min(
    tuning.auditCap,
    Math.round(sideCash(save, side) * tuning.auditRate),
  );

export function trapRestriction(save: Save, id: TrapId, by: CardSide) {
  const target = opposite(by);
  switch (id) {
    case "freeze":
      return cardStatus(save, target).frozen ? "對方已經被凍結" : "";
    case "snatch":
    case "burn":
      return cardHand(save, target).length ? "" : "對方沒有地圖卡";
    case "closure":
      return trapTargets(save, id, target).length ? "" : "對方沒有街區";
    case "rentup":
      if (save.chenxi.mapCards.rentUp[target]) return "對方已經被漲房租";
      return ownedTiles(save.chenxi.districts, by).length ? "" : "你沒有街區";
    case "audit":
      return sideCash(save, target) >= 1 ? "" : "對方沒有現金";
    case "poach":
      return (target === "player"
        ? save.chenxi.jobLevel
        : save.chenxi.shadow.jobLevel) > 1
        ? ""
        : "對方已經是最低職級";
    case "beastaway":
      return trapTargets(save, id, target).length ? "" : "對方沒有駐守靈獸";
    case "bearrumor":
      return save.chenxi.story.awakened ? "" : "股市還沒開";
    default:
      return "";
  }
}

export function reverseTrapPath(
  save: Save,
  tile: number,
  total = tuning.lostSteps,
) {
  const path = [tile];
  let walker = { ...save, boardTile: tile };
  for (let steps = total; steps > 0; steps--) {
    walker = reverseChenxiStep(walker, steps).save;
    path.push(walker.boardTile);
  }
  return path;
}

const canTarget = (save: Save, play: TrapPlay, by: CardSide) =>
  !needsTarget(play.id) ||
  (play.target !== undefined &&
    trapTargets(save, play.id, opposite(by)).includes(play.target));

export function resolveTrap(
  save: Save,
  play: TrapPlay,
  {
    by,
    defense = "ask",
    random = Math.random,
  }: {
    by: CardSide;
    defense?: DefenseChoice;
    random?: () => number;
  },
): TrapResult {
  const status = cardStatus(save, by);
  const [stat, cash] = trapCosts[mapCards[play.id].grade];
  if (
    !save.chenxi.shadow.active ||
    status.frozen ||
    status.usedTurn === save.turn ||
    (by === "player" &&
      (save.chenxi.mapCards.armed || save.chenxi.mapCards.extraRoll)) ||
    (by === "shadow" &&
      (!save.chenxi.story.awakened || sideCash(save, by) < cash)) ||
    !cardHand(save, by).includes(play.id) ||
    trapRestriction(save, play.id, by) ||
    !canTarget(save, play, by)
  ) {
    return { save, events: [] };
  }
  save = consumeCard(save, by, play.id);
  if (by === "player") save = changeValue(save, randomStat(random), -stat).save;
  else save = withCash(save, by, sideCash(save, by) - cash);
  save = logCard(
    setCardStatus(save, by, {
      usedTurn: save.turn,
      ...(by === "shadow" ? { lastTrapTurn: save.turn } : {}),
    }),
    by,
    play.id,
  );
  return continueTrap(save, play, by, false, defense, random, [
    { kind: "played", play, side: by },
  ]);
}

function withCash(save: Save, side: CardSide, cash: number): Save {
  return side === "player"
    ? { ...save, cash }
    : {
        ...save,
        chenxi: { ...save.chenxi, shadow: { ...save.chenxi.shadow, cash } },
      };
}

function continueTrap(
  save: Save,
  play: TrapPlay,
  by: CardSide,
  reflected: boolean,
  defense: DefenseChoice,
  random: () => number,
  events: TrapEvent[],
  after?: Defense,
): TrapResult {
  const side = opposite(by);
  const hand = cardHand(save, side);
  const afterInsurance = after === "insurance";
  const mirror = !reflected && !after && hand.includes("mirror");
  if (!mirror && !afterInsurance && cardStatus(save, side).shielded) {
    const actor = side === "player" ? "你的" : "影的";
    return {
      save: setCardStatus(save, side, { shielded: false }),
      events: [
        ...events,
        {
          kind: "blocked",
          play,
          side,
          notice: `${actor}防護罩擋下了「${mapCards[play.id].name}」。`,
        },
      ],
    };
  }
  const amount =
    play.id === "audit"
      ? Math.ceil(auditAmount(save, side) * trapEffectRate(save, side))
      : 0;
  const insurance =
    !afterInsurance &&
    amount > 0 &&
    hand.includes("insurance") &&
    (side === "player" || defendPayment(save, side, amount, "insurance").used);
  const charm =
    after !== "beastcharm" &&
    play.id === "beastaway" &&
    hand.includes("beastcharm");
  const card = mirror
    ? "mirror"
    : insurance
      ? "insurance"
      : charm
        ? "beastcharm"
        : null;
  if (!card) return applyTrap(save, play, by, random, events, amount);
  const pending: PendingTrap = { play, by, reflected, card, amount };
  if (side === "player" && defense === "ask") return { save, events, pending };
  return answerTrap(
    save,
    pending,
    side === "shadow" || defense === "use",
    random,
    events,
    defense,
  );
}

export function answerTrap(
  save: Save,
  pending: PendingTrap,
  use: boolean,
  random = Math.random,
  events: TrapEvent[] = [],
  nextDefense: DefenseChoice = "ask",
): TrapResult {
  const { play, by, reflected, card, amount = 0 } = pending;
  const side = opposite(by);
  if (!use || !cardHand(save, side).includes(card))
    return continueTrap(
      save,
      play,
      by,
      reflected,
      nextDefense,
      random,
      events,
      card,
    );
  save = consumeCard(save, side, card);
  const name = mapCards[play.id].name;
  const actor = side === "player" ? "你的" : "影的";
  if (card === "beastcharm")
    return {
      save,
      events: [
        ...events,
        {
          kind: "blocked",
          play,
          side,
          notice: `${actor}靈獸護符擋下了「${name}」。`,
        },
      ],
    };
  if (card === "insurance")
    return applyTrap(
      save,
      play,
      by,
      random,
      [...events, { kind: "insured", play, side }],
      Math.ceil(amount * tuning.insuranceFraction),
    );
  events = [
    ...events,
    {
      kind: "reflected",
      play,
      side,
      notice: `${actor}反彈鏡把「${name}」彈回給${by === "shadow" ? "影" : "你"}。`,
    },
  ];
  const target =
    play.id === "closure" || play.id === "beastaway"
      ? pick(trapTargets(save, play.id, by), random)
      : play.target;
  const bounced = { ...play, target };
  if (!canTarget(save, bounced, side))
    return {
      save,
      events: [
        ...events,
        { kind: "fizzled", play: bounced, side: by, notice: "效果落空" },
      ],
    };
  return continueTrap(save, bounced, side, true, nextDefense, random, events);
}

function applyTrap(
  save: Save,
  play: TrapPlay,
  by: CardSide,
  random: () => number,
  events: TrapEvent[],
  amount: number,
): TrapResult {
  const side = opposite(by);
  const who = side === "player" ? "你" : "影";
  const name = mapCards[play.id].name;
  const event: TrapEvent = {
    kind: "applied",
    play,
    side,
    notice: `「${name}」生效了。`,
  };
  const fizzle = (notice = "效果落空"): TrapResult => ({
    save,
    events: [...events, { ...event, kind: "fizzled", notice }],
  });
  // A mirrored rent increase keeps its original effect even if its new beneficiary owns no land.
  if (play.id !== "rentup" && trapRestriction(save, play.id, by))
    return fizzle();
  const half = trapEffectRate(save, side) < 1;
  switch (play.id) {
    case "freeze":
      if (freezeImmune(save, side)) return fizzle("對方剛解凍，免疫凍結");
      if (half && random() < 0.5)
        return fizzle("消防員把凍結擋下一半，效果落空。");
      save = setCardStatus(save, side, { frozen: true });
      break;
    case "snatch":
    case "burn": {
      if (half && random() < 0.5)
        return fizzle("消防員把陷阱擋下一半，效果落空。");
      const targetHand = cardHand(save, side);
      const index = Math.floor(random() * targetHand.length);
      const id = targetHand[index];
      if (!isMapCardId(id)) return fizzle();
      save = setHand(
        save,
        side,
        targetHand.filter((_, i) => index !== i),
      );
      if (play.id === "snatch") {
        save = setHand(save, by, [...cardHand(save, by), id]);
        if (by === "player") {
          event.drawn = id;
          event.notice = `搶到了「${mapCards[id].name}」。`;
        }
      } else event.notice = "燒掉了一張地圖卡";
      break;
    }
    case "closure": {
      const tile = Number(play.target);
      const { closed } = save.chenxi.mapCards;
      save = setMapCards(save, {
        closed: {
          ...closed,
          [tile]: Math.max(
            closed[tile] ?? 0,
            save.turn +
              Math.ceil(tuning.closureTurns * trapEffectRate(save, side)),
          ),
        },
      });
      break;
    }
    case "rentup":
      save = setMapCards(save, {
        rentUp: { ...save.chenxi.mapCards.rentUp, [side]: true },
      });
      break;
    case "lost": {
      const steps = Math.max(
        1,
        Math.ceil(tuning.lostSteps * trapEffectRate(save, side)),
      );
      const path = reverseTrapPath(
        save,
        side === "player" ? save.boardTile : save.chenxi.shadow.tile,
        steps,
      );
      const tile = path.at(-1)!;
      event.path = path;
      event.notice = `「迷路」讓${who}倒退了 ${steps} 格。`;
      save = setCardStatus(save, side, { lost: true });
      if (side === "player")
        save = { ...save, boardTile: tile, previousTile: null, nextTile: null };
      else
        save = {
          ...save,
          chenxi: {
            ...save.chenxi,
            shadow: { ...save.chenxi.shadow, tile, previousTile: null },
          },
        };
      break;
    }
    case "audit":
      save = withCash(save, side, Math.max(0, sideCash(save, side) - amount));
      break;
    case "poach": {
      if (random() < tuning.poachFailure) return fizzle("「挖角」失敗了。");
      if (half && random() < 0.5)
        return fizzle("消防員把挖角擋下一半，效果落空。");
      const { chenxi } = save;
      if (side === "player")
        save = {
          ...save,
          chenxi: { ...chenxi, jobLevel: chenxi.jobLevel === 3 ? 2 : 1 },
        };
      else
        save = {
          ...save,
          chenxi: {
            ...chenxi,
            shadow: {
              ...chenxi.shadow,
              jobLevel: chenxi.shadow.jobLevel === 3 ? 2 : 1,
            },
          },
        };
      break;
    }
    case "beastaway": {
      if (half && random() < 0.5)
        return fizzle("消防員把陷阱擋下一半，效果落空。");
      const tile = Number(play.target);
      save = releaseStation(save, tile);
      event.notice = "靈獸離開了";
      break;
    }
    case "bearrumor":
      save = movePrice(
        save,
        play.target as StockId,
        -tuning.bearSwing * trapEffectRate(save, side),
      );
      break;
  }
  return { save, events: [...events, event] };
}
