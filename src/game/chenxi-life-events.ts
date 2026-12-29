import { choiceEvents, type EventChoices } from "../data/choice-events";
import { isMapCardId } from "../data/map-cards";
import type { StoredBeast } from "./beast-party-schema";
import { battleTuning } from "../data/battle-tuning";
import { isCardId } from "../data/battle-cards";
import {
  chenxiBoard,
  districtAt,
  districtLabel,
  districtTileIds,
} from "../data/chenxi-board";
import {
  lifeEventCategories,
  lifeEventTuning as tune,
  type LifeEvent,
} from "../data/chenxi-life-events";
import { stockIds, stocks, type StockId } from "../data/chenxi-stocks";
import { chenxiMoney } from "../data/chenxi-story";
import { walkStep } from "./board";
import { beastLabel, getParty, replaceBeast } from "./beast-party";
import { levelUpBeast, type BeastLevelUp } from "./beast-growth";
import {
  drawCardTile,
  drawMapCard,
  drawnCardName,
  grantCard,
  type CardDraw,
} from "./card-draw";
import { chenxiStep, onDistrictUpgraded, type JobLevel } from "./chenxi";
import { securityCountersBuyout } from "./job-map-skills";
import { withDistricts, stationedBeast } from "./chenxi-stations";
import { movePrice } from "./chenxi-stocks";
import { activeDeity, changeValue, pick, randomStat } from "./deities";
import { opposite, setHand, sideCash, type CardSide } from "./map-card-state";
import { STAT_LABELS, type Stat } from "./opening";
import type { Save } from "./saves";

type Effect = { side: CardSide | "city"; text: string; stockLabel?: string };
export type LifeEventResult = {
  save: Save;
  event: LifeEvent;
  effects: Effect[];
  growth: BeastLevelUp[];
  cashLoss?: number;
  nothing?: true;
  protected?: true;
  choice?: EventChoices;
  choiceText?: string;
};

const signed = (amount: number) =>
  `${amount < 0 ? "−" : amount > 0 ? "+" : ""}${Math.abs(amount).toLocaleString("zh-TW")}`;
export const lifeCashText = (amount: number) => `現金 ${signed(amount)}`;
const level = (value: number) => Math.max(1, Math.min(3, value)) as JobLevel;
const select = <T>(items: readonly T[], random: () => number) =>
  items.length ? pick(items, random) : undefined;

function shadowChanges(
  save: Save,
  changes: Partial<Save["chenxi"]["shadow"]>,
): Save {
  return {
    ...save,
    chenxi: { ...save.chenxi, shadow: { ...save.chenxi.shadow, ...changes } },
  };
}

function districtOf(save: Save, owner: CardSide, random: () => number) {
  return select(
    districtTileIds.filter(
      (tile) => save.chenxi.districts[tile]?.owner === owner,
    ),
    random,
  );
}

type EventBeast =
  StoredBeast | (Save["chenxi"]["economy"]["lots"][string] & { tile: number });

function participants(save: Save, side: CardSide): EventBeast[] {
  if (side === "player") return getParty(save.chenxi);
  return districtTileIds.flatMap((tile) => {
    const station = stationedBeast(save, tile);
    return station?.owner === "shadow" ? [{ ...station, tile }] : [];
  });
}

type HeldCard = {
  card: CardDraw;
  location: "hand" | "cardBox" | "mapHand";
  index: number;
};

function cardsHeld(save: Save, side: CardSide): HeldCard[] {
  const map = (
    side === "shadow" ? save.chenxi.shadow : save.chenxi
  ).mapHand.flatMap((id, index): HeldCard[] =>
    isMapCardId(id)
      ? [{ card: { kind: "map", id }, location: "mapHand", index }]
      : [],
  );
  if (side === "shadow") return map;
  const battle = (["hand", "cardBox"] as const).flatMap((location) =>
    save.chenxi[location].flatMap((id, index): HeldCard[] =>
      isCardId(id) ? [{ card: { kind: "battle", id }, location, index }] : [],
    ),
  );
  return [...battle, ...map];
}

function removeCard(save: Save, side: CardSide, { location, index }: HeldCard) {
  if (side === "shadow")
    return setHand(
      save,
      side,
      save.chenxi.shadow.mapHand.filter((_, i) => i !== index),
    );
  const cards = save.chenxi[location].filter((_, i) => i !== index);
  return { ...save, chenxi: { ...save.chenxi, [location]: cards } };
}

function protectsLifeEvent(save: Save, event: LifeEvent) {
  return (
    tune.badEvents.includes(event.no) && activeDeity(save)?.id === "guard-lion"
  );
}

export function applyLifeEvent(
  initial: Save,
  event: LifeEvent,
  side: CardSide,
  random = Math.random,
): LifeEventResult | null {
  const result: LifeEventResult = {
    save: initial,
    event,
    effects: [],
    growth: [],
  };
  if (side === "player" && protectsLifeEvent(initial, event))
    return { ...result, protected: true };
  const other = opposite(side);
  const add = (side: Effect["side"], text: string) =>
    result.effects.push({ side, text });

  function stats(target: CardSide, entries: [Stat, number][]) {
    if (target === "shadow") {
      const old = result.save.chenxi.shadow.jobLevel;
      const jobLevel = level(old + Math.sign(entries[0][1]));
      result.save = shadowChanges(result.save, { jobLevel });
      add(target, `職級 ${signed(jobLevel - old)}`);
      return;
    }
    for (const [stat, delta] of entries) {
      const changed = changeValue(result.save, stat, delta);
      result.save = changed.save;
      add(target, `${STAT_LABELS[stat]} ${signed(changed.change.amount)}`);
    }
  }

  function cash(target: CardSide, delta: number) {
    const before = sideCash(result.save, target);
    const after = Math.max(0, before + delta);
    result.save =
      target === "player"
        ? { ...result.save, cash: after }
        : shadowChanges(result.save, { cash: after });
    if (target === "player" && delta < 0) result.cashLoss = -delta;
    add(target, lifeCashText(after - before));
  }

  function beast(
    target: CardSide,
    member: ReturnType<typeof participants>[number],
    delta: number,
  ) {
    const previous = member.level;
    const growth =
      delta > 0 && previous < battleTuning.maxBeastLevel
        ? levelUpBeast(member, delta)
        : null;
    const next =
      growth?.beast ??
      (delta < 0
        ? { ...member, level: Math.max(1, previous - 1), xp: 0 }
        : member);
    const { chenxi } = result.save;
    if (
      target === "shadow" &&
      "tile" in next &&
      typeof next.tile === "number"
    ) {
      const { tile, ...station } = next;
      const { economy } = chenxi;
      result.save = {
        ...result.save,
        chenxi: {
          ...chenxi,
          economy: { ...economy, lots: { ...economy.lots, [tile]: station } },
        },
      };
    } else if (target === "player") {
      result.save = replaceBeast(result.save, next);
      if (growth) result.growth.push(growth);
    }
    add(
      target,
      `${beastLabel(result.save, next)} 等級 ${signed(next.level - previous)}`,
    );
    if (target === "shadow" && growth)
      for (const evolution of growth.evolutions)
        add(target, `${evolution.from}進化成${evolution.to}`);
  }

  function stocksMove(ids: readonly StockId[], pct: number) {
    for (const id of ids) {
      const oldPrice = result.save.chenxi.stocks.market[id].price;
      result.save = movePrice(result.save, id, pct);
      const price = result.save.chenxi.stocks.market[id].price;
      result.effects.push({
        side: "city",
        stockLabel: `${stocks.find((stock) => stock.id === id)!.name}股價`,
        text: `${chenxiMoney(oldPrice)} → ${chenxiMoney(price)}`,
      });
    }
  }

  function districtLevel(target: CardSide, tile: number, delta: number) {
    const { districts } = result.save.chenxi;
    const property = districts[tile];
    const next = level(property.level + delta);
    const change = next - property.level;
    if (change) {
      const { price } = districtAt(tile)!;
      result.save = withDistricts(result.save, {
        ...districts,
        [tile]: {
          ...property,
          level: next,
          invested: Math.max(price, property.invested + change * price),
        },
      });
      if (change > 0) result.save = onDistrictUpgraded(result.save, tile);
    }
    add(
      target,
      `${districtLabel(tile)} ${change ? `等級 ${signed(change)}` : "無效果"}`,
    );
  }

  function districtTransfers(transfers: { tile: number; owner?: CardSide }[]) {
    const districts = { ...result.save.chenxi.districts };
    const cleared = new Set(result.save.chenxi.clearedGuardians);
    for (const { tile, owner } of transfers) {
      const property = districts[tile];
      if (
        property?.owner === "player" &&
        owner === "shadow" &&
        securityCountersBuyout(result.save)
      ) {
        add("player", `保全反擊，守住${districtLabel(tile)}`);
        continue;
      }
      if (property)
        add(
          property.owner === "player" ? "player" : "shadow",
          `失去${districtLabel(tile)}`,
        );
      if (owner) {
        districts[tile] = {
          ...(property ?? { level: 1, invested: districtAt(tile)!.price }),
          owner,
        };
        if (!property) cleared.add(tile);
        add(owner, `取得${districtLabel(tile)}`);
      } else delete districts[tile];
    }
    const updated = withDistricts(result.save, districts);
    result.save = {
      ...updated,
      chenxi: { ...updated.chenxi, clearedGuardians: [...cleared] },
    };
  }

  function receive(target: CardSide, card: CardDraw) {
    if (target === "player") result.save = grantCard(result.save, card);
    else {
      if (card.kind === "battle")
        card = { kind: "map", id: drawMapCard(random) };
      result.save = setHand(result.save, target, [
        ...result.save.chenxi.shadow.mapHand,
        card.id,
      ]);
    }
    add(target, `獲得${drawnCardName(card)}`);
  }

  function travel(forward: boolean) {
    let save = result.save;
    const shadow = side === "shadow";
    let tile = shadow ? save.chenxi.shadow.tile : save.boardTile;
    let previousTile: number | null = null;
    for (let step = 0; step < tune.travelSteps; step++) {
      previousTile = forward ? tile : null;
      const next: number = forward
        ? chenxiBoard.tiles[tile].next[0]
        : tile === 48
          ? 12
          : tile === 0
            ? 47
            : tile - 1;
      if (shadow) {
        const { mapHand, cash } = save.chenxi.shadow;
        const start = forward && next === chenxiBoard.start;
        const reward = start
          ? walkStep(
              chenxiBoard,
              { ...save, boardTile: tile, nextTile: next },
              tune.travelSteps - step,
            ).reward
          : 0;
        save = shadowChanges(save, {
          tile: next,
          previousTile,
          cash: cash + reward,
          mapHand: start ? [...mapHand, drawMapCard(random, true)] : mapHand,
        });
      } else if (forward) {
        const move = chenxiStep(
          { ...save, nextTile: next },
          tune.travelSteps - step,
          random,
        );
        save = move.save;
        result.growth.push(
          ...move.beastLevelUps.filter(
            ({ fromLevel, toLevel }) => toLevel > fromLevel,
          ),
        );
        if (move.card)
          add(side, `獲得${drawnCardName({ kind: "map", id: move.card })}`);
        if (move.reward) add(side, lifeCashText(move.reward));
        if (move.spouseBonus) add(side, `配偶給予四維各 +${move.spouseBonus}`);
      } else
        save = { ...save, boardTile: next, previousTile: null, nextTile: null };
      tile = next;
    }
    result.save = save;
    add(side, `${forward ? "前進" : "後退"} ${tune.travelSteps} 格`);
  }

  switch (event.no) {
    case 1:
      stats(side, [[randomStat(random), tune.stats.reading]]);
      break;
    case 2:
      stats(side, [
        ["intellect", tune.stats.intellect],
        ["fitness", tune.stats.fitness],
      ]);
      break;
    case 3:
      stats(side, [
        ["charm", tune.stats.charm],
        ["morality", tune.stats.morality],
      ]);
      break;
    case 4: {
      const stat = randomStat(random);
      stats(side, [[stat, tune.stats.credit]]);
      stats(other, [[stat, -tune.stats.credit]]);
      break;
    }
    case 5:
    case 6:
    case 7:
    case 8:
    case 9:
      cash(side, tune.cash[event.no]);
      break;
    case 10:
    case 11:
    case 12:
    case 13: {
      const members = participants(initial, side);
      if (!members.length) return null;
      const rival =
        event.no === 13
          ? select(participants(initial, other), random)
          : undefined;
      if (event.no === 13 && !rival) return null;
      const targets = event.no === 12 ? members : [pick(members, random)];
      for (const member of targets)
        beast(side, member, event.no === 11 ? -1 : 1);
      if (rival) beast(other, rival, -1);
      break;
    }
    case 14:
    case 15:
      stocksMove(stockIds, event.no === 14 ? tune.marketAll : -tune.marketAll);
      break;
    case 16:
    case 17:
      stocksMove(
        [pick(stockIds, random)],
        event.no === 16 ? tune.marketOne : -tune.marketOne,
      );
      break;
    case 18:
    case 19:
    case 20: {
      const target = event.no === 20 ? other : side;
      const tile = districtOf(initial, target, random);
      if (tile === undefined) return null;
      districtLevel(target, tile, event.no === 18 ? 1 : -1);
      break;
    }
    case 21: {
      const ours = districtOf(initial, side, random);
      const theirs = districtOf(initial, other, random);
      if (ours === undefined || theirs === undefined) return null;
      const delta = random() < tune.transferChance ? 1 : -1;
      districtLevel(side, ours, delta);
      districtLevel(other, theirs, -delta);
      break;
    }
    case 22: {
      const tile = select(
        districtTileIds.filter((id) => !initial.chenxi.districts[id]),
        random,
      );
      if (tile === undefined) cash(side, tune.inheritanceCash);
      else districtTransfers([{ tile, owner: side }]);
      break;
    }
    case 23: {
      const tile = districtOf(initial, side, random);
      if (tile === undefined) return null;
      districtTransfers([{ tile }]);
      break;
    }
    case 24: {
      const ours = districtOf(initial, side, random);
      const theirs = districtOf(initial, other, random);
      if (ours === undefined || theirs === undefined)
        return { ...result, nothing: true };
      districtTransfers([
        { tile: ours, owner: other },
        { tile: theirs, owner: side },
      ]);
      break;
    }
    case 25: {
      const tile = select(
        districtTileIds.filter((id) => initial.chenxi.districts[id]),
        random,
      );
      if (tile === undefined) return null;
      const owner =
        initial.chenxi.districts[tile].owner === "player" ? "shadow" : "player";
      districtTransfers([
        { tile, owner: random() < tune.transferChance ? owner : undefined },
      ]);
      break;
    }
    case 26:
      receive(
        side,
        side === "shadow"
          ? { kind: "map", id: drawMapCard(random) }
          : drawCardTile(random),
      );
      break;
    case 27:
    case 28: {
      const target = event.no === 27 ? side : other;
      const held = select(cardsHeld(initial, target), random);
      if (!held) return null;
      const { card } = held;
      result.save = removeCard(initial, target, held);
      add(target, `失去${drawnCardName(card)}`);
      if (event.no === 28) receive(side, card);
      break;
    }
    case 29:
    case 32: {
      const key = event.no === 29 ? "skipTurn" : "doubleSalary";
      result.save =
        side === "shadow"
          ? shadowChanges(initial, { [key]: true })
          : {
              ...initial,
              chenxi: {
                ...initial.chenxi,
                lifeEffects: { ...initial.chenxi.lifeEffects, [key]: true },
              },
            };
      add(side, event.no === 29 ? "下一回合暫停" : "下次薪水加倍");
      break;
    }
    case 30:
    case 31:
      travel(event.no === 30);
      break;
  }
  return result;
}

function selectEvent(random: () => number) {
  const category = pick(lifeEventCategories, random);
  const total = category.reduce(
    (sum, event) => sum + tune.weights[event.rarity],
    0,
  );
  let roll = random() * total;
  return (
    category.find((event) => (roll -= tune.weights[event.rarity]) < 0) ??
    category.at(-1)!
  );
}

export function drawLifeEvent(
  save: Save,
  side: CardSide,
  random = Math.random,
  offerChoices = false,
): LifeEventResult {
  const draw = (event: LifeEvent) => {
    const choice =
      offerChoices && side === "player" && !protectsLifeEvent(save, event)
        ? choiceEvents[`chenxi-life-${event.no}`]
        : undefined;
    return choice
      ? { save, event, choice, effects: [], growth: [] }
      : applyLifeEvent(save, event, side, random);
  };
  const first = draw(selectEvent(random));
  if (first) return first;
  const event = selectEvent(random);
  return (
    draw(event) ?? {
      save,
      event,
      nothing: true,
      effects: [],
      growth: [],
    }
  );
}
