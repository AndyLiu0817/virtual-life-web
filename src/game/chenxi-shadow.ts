import { drawMapCard } from "./card-draw";
import { mintBeast, releaseBeastGear } from "./beast-party";
import { beastStats } from "../data/beasts";
import { battleTuning } from "../data/battle-tuning";
import { chenxiBoard, districtAt, districtLabel } from "../data/chenxi-board";
import { chenxiLot } from "../data/chenxi-economy";
import { jobByName } from "../data/chenxi-jobs";
import { chenxiMainline } from "../data/chenxi-mainline";
import * as script from "../data/chenxi-mainline-script";
import { chenxiMoney } from "../data/chenxi-story";
import type { Enemy, Outcome } from "./battle";
import { directions, rollDice, walkStep } from "./board";
import {
  canRollChenxi,
  forcedPurchase,
  onDistrictUpgraded,
  promotion,
  rivalOwner,
  toll,
  type JobLevel,
} from "./chenxi";
import { lotBuyoutPrice, lotToll, type BeastLot } from "./chenxi-lots";
import { tollDividend } from "./chenxi-stocks";
import { nextClue } from "./chenxi-story";
import type { Save } from "./saves";

const config = chenxiMainline.shadow;
type Shadow = Save["chenxi"]["shadow"];

export function withShadow(save: Save, changes: Partial<Shadow>): Save {
  return {
    ...save,
    chenxi: { ...save.chenxi, shadow: { ...save.chenxi.shadow, ...changes } },
  };
}

export function creditRival(save: Save, owner: string, amount: number) {
  return owner === rivalOwner && amount
    ? withShadow(save, { cash: save.chenxi.shadow.cash + amount })
    : save;
}

export function shadowJob(save: Save, owner = rivalOwner) {
  return owner === rivalOwner ? save.chenxi.shadow.job : undefined;
}

function payPlayer(save: Save, amount: number, districtTile?: number) {
  let { cash } = save.chenxi.shadow;
  const districts = { ...save.chenxi.districts };
  const assets = Object.entries(districts)
    .filter(([, property]) => property.owner === rivalOwner)
    .sort(([, a], [, b]) => a.invested - b.invested);
  for (const [tile, property] of assets) {
    if (cash >= amount) break;
    cash += property.invested;
    delete districts[tile];
  }
  const paid = Math.min(cash, amount);
  const dividend =
    districtTile === undefined
      ? 0
      : tollDividend(save, districtTile, paid, "player").dividend;
  return {
    paid,
    dividend,
    save: withShadow(
      {
        ...save,
        cash: save.cash + paid - dividend,
        chenxi: { ...save.chenxi, districts },
      },
      { cash: cash - paid + dividend },
    ),
  };
}

const canBuyOut = (save: Save, price: number, random: () => number) =>
  save.chenxi.shadow.cash - price >= config.buyoutReserve &&
  random() < config.buyoutChance;

function districtLanding(save: Save, tile: number, random: () => number) {
  const district = districtAt(tile)!;
  const { districts, shadow } = save.chenxi;
  const property = districts[tile];
  const name = districtLabel(tile);
  if (property?.owner === "player") {
    const payment = payPlayer(
      save,
      toll(save, tile, undefined, shadow.job),
      tile,
    );
    save = payment.save;
    const notice = payment.dividend
      ? `影付給你過路費 ${chenxiMoney(payment.paid)}（大股東影分走 ${chenxiMoney(payment.dividend)}）。`
      : `影付給你過路費 ${chenxiMoney(payment.paid)}。`;
    if (!canBuyOut(save, property.invested * 2, random))
      return { save, notice };
    const purchase = forcedPurchase(
      property,
      rivalOwner,
      save.chenxi.shadow.cash,
      false,
    );
    const updated = withShadow(
      {
        ...save,
        cash: save.cash + purchase.price,
        chenxi: {
          ...save.chenxi,
          districts: { ...save.chenxi.districts, [tile]: purchase.property },
        },
      },
      { cash: save.chenxi.shadow.cash - purchase.price },
    );
    return { save: updated, notice, buyout: { name, price: purchase.price } };
  }
  if (property && (property.owner !== rivalOwner || property.level === 3))
    return { save };
  const owned = district.tiles.filter(
    (id) => districts[id]?.owner === rivalOwner,
  ).length;
  const reserve = property
    ? owned === district.tiles.length
      ? config.reserve
      : config.buildReserve
    : owned
      ? 0
      : config.reserve;
  if (shadow.cash - district.price < reserve) return { save };
  const updated = withShadow(
    {
      ...save,
      chenxi: {
        ...save.chenxi,
        districts: {
          ...districts,
          [tile]: {
            owner: rivalOwner,
            level: ((property?.level ?? 0) + 1) as JobLevel,
            invested: (property?.invested ?? 0) + district.price,
          },
        },
      },
    },
    { cash: shadow.cash - district.price },
  );
  return {
    save: property ? onDistrictUpgraded(updated, tile) : updated,
    notice: property ? `影加蓋了${name}。` : `影買下${name}。`,
  };
}

function jobLanding(save: Save, random: () => number) {
  const { shadow } = save.chenxi;
  const gross = Math.round(
    jobByName(shadow.job).income * shadow.jobLevel * 2000,
  );
  const next = config.career.findIndex((job) => job === shadow.job);
  const career = next >= 0 ? config.career[next + 1] : undefined;
  const promoted = promotion(
    {
      ...save,
      cash: shadow.cash + gross,
      chenxi: {
        ...save.chenxi,
        job: shadow.job,
        jobLevel: shadow.jobLevel,
        debt: 0,
      },
    },
    gross,
    random,
  ).save;
  return {
    save: withShadow(save, {
      cash: promoted.cash,
      job: shadow.jobLevel === 3 && career ? career : shadow.job,
      jobLevel: shadow.jobLevel === 3 && career ? 1 : promoted.chenxi.jobLevel,
    }),
    notice: "影領了薪水。",
  };
}

function lotLanding(save: Save, tile: number, random: () => number) {
  const lot = save.chenxi.economy.lots[tile];
  function setLot(current: Save, updated: BeastLot): Save {
    const { economy } = current.chenxi;
    return {
      ...current,
      chenxi: {
        ...current.chenxi,
        economy: { ...economy, lots: { ...economy.lots, [tile]: updated } },
      },
    };
  }
  if (!lot) {
    const level = Math.max(1, shadowLevel(save.turn) + config.lotLevelOffset);
    const minted = mintBeast(save, config.lotBeast, level);
    return {
      save: setLot(minted.save, {
        ...minted.beast,
        owner: rivalOwner,
        invested: 0,
      }),
      notice: "影在空地放了靈獸。",
    };
  }
  if (lot.owner !== "player") return { save };
  const payment = payPlayer(save, lotToll(lot));
  save = payment.save;
  const notice = `影付給你過路費 ${chenxiMoney(payment.paid)}。`;
  const price = lotBuyoutPrice(lot);
  if (!canBuyOut(save, price, random)) return { save, notice };
  const released = {
    ...save,
    chenxi: {
      ...save.chenxi,
      economy: releaseBeastGear(save.chenxi.economy, lot.id),
    },
  };
  const updated = setLot(released, { ...lot, owner: rivalOwner });
  return {
    save: withShadow(
      { ...updated, cash: updated.cash + price },
      { cash: save.chenxi.shadow.cash - price },
    ),
    notice,
    buyout: { name: "靈獸格", price },
  };
}

export function canDuelShadow(save: Save, turn = save.turn) {
  const { story, shadow, beast } = save.chenxi;
  return (
    story.awakened &&
    !!beast &&
    shadow.active &&
    shadow.tile === save.boardTile &&
    shadow.lastDuelTurn !== turn
  );
}

export function shadowTurn(save: Save, dice?: number[], random = Math.random) {
  if (!save.chenxi.shadow.active || !canRollChenxi(save)) return null;
  const values = dice ?? rollDice(2, random);
  const { shadow } = save.chenxi;
  const path = [shadow.tile];
  const mapHand = [...shadow.mapHand];
  let walker = {
    ...save,
    boardTile: shadow.tile,
    previousTile: shadow.previousTile,
    nextTile: null as number | null,
    cash: shadow.cash,
  };
  for (
    let steps = values.reduce((sum, value) => sum + value, 0);
    steps > 0;
    steps--
  ) {
    const choices = directions(chenxiBoard, walker);
    walker.nextTile =
      choices.length > 1
        ? choices[Math.floor(random() * choices.length)]
        : choices[0];
    walker = walkStep(chenxiBoard, walker, steps).save;
    path.push(walker.boardTile);
    if (walker.boardTile === chenxiBoard.start)
      mapHand.push(drawMapCard(random, true));
  }
  const tile = walker.boardTile;
  save = withShadow(save, {
    cash: walker.cash,
    tile,
    previousTile: walker.previousTile,
  });
  const kind = chenxiBoard.tiles[tile].kind;
  if (kind === "card") mapHand.push(drawMapCard(random));
  save = withShadow(save, { mapHand });
  const result: {
    save: Save;
    notice?: string;
    buyout?: { name: string; price: number };
  } =
    kind === "district"
      ? districtLanding(save, tile, random)
      : kind === "job"
        ? jobLanding(save, random)
        : save.chenxi.story.awakened &&
            chenxiLot.tiles.some((id) => id === tile)
          ? lotLanding(save, tile, random)
          : { save };
  return { ...result, dice: values, path, duel: canDuelShadow(result.save) };
}

export const shadowLevel = (turn: number) =>
  Math.min(
    battleTuning.maxBeastLevel,
    1 +
      Math.floor(turn / battleTuning.turnsPerEnemyLevel) +
      config.beastLevelBonus,
  );

export function shadowEnemy(save: Save): Enemy {
  const species = config.beast;
  const level = shadowLevel(save.turn);
  const stats = beastStats(species, level);
  const scale = config.duelScale;
  return {
    ...stats,
    species,
    level,
    name: "影",
    hp: Math.round(stats.hp * scale.hp),
    attack: Math.round(stats.attack * scale.attack),
    defense: Math.round(stats.defense * scale.defense),
    speed: Math.round(stats.speed * scale.speed),
  };
}

export function shadowDialogue({ chenxi: { shadow } }: Save) {
  const { duels, wins, wavered, line } = shadow;
  const waver = duels > 0 && !wavered && wins === 2;
  return {
    waver,
    open:
      duels === 0
        ? script.duelReveal
        : waver
          ? script.waverOpen
          : wavered
            ? script.afterOpen[line % script.afterOpen.length]
            : script.duelOpen[line % script.duelOpen.length],
    win: waver
      ? script.waverWin
      : wavered
        ? script.afterWin
        : script.duelWin[line % script.duelWin.length],
    loss: waver
      ? script.waverLoss
      : wavered
        ? script.afterLoss
        : script.duelLoss[line % script.duelLoss.length],
  };
}

export function settleShadowDuel(
  save: Save,
  outcome: Outcome,
  penalty: number,
  turn = save.turn,
) {
  const { shadow } = save.chenxi;
  const clue = outcome === "win" ? nextClue(save) : null;
  const cash =
    outcome === "win" && !clue
      ? Math.floor(shadow.cash * config.duelCashRate)
      : 0;
  return {
    save: withShadow(
      { ...(clue?.save ?? save), cash: save.cash + cash },
      {
        wins: shadow.wins + Number(outcome === "win"),
        losses: shadow.losses + Number(outcome === "loss"),
        duels: shadow.duels + 1,
        line: shadow.line + 1,
        lastDuelTurn: turn,
        cash: shadow.cash - cash + (outcome === "loss" ? penalty : 0),
      },
    ),
    cash,
    scenes: clue?.scenes ?? [],
  };
}
