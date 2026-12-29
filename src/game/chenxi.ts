import { careerLapDefaults } from "../data/career-tuning";
import { lifeEventTuning } from "../data/chenxi-life-events";
import { majorTuning } from "../data/majors";
import { closedDistrict, districtCharge } from "./map-card-state";
import { drawMapCard, grantCard } from "./card-draw";
import { mapCardsDefaults } from "./map-card-schema";
import { bossDefaults, resultDefaults } from "./boss-schema";
import { growBeastsAtStart } from "./beast-growth";
import { chenxiStocks } from "../data/chenxi-stocks";
import { stockDefaults } from "./chenxi-stock-schema";
import {
  boostDistrictStock,
  sellStock,
  stocksByPlayerValue,
  stockTradeValue,
  tollDividend,
} from "./chenxi-stocks";
import { economyDefaults } from "./chenxi-economy-schema";
import {
  chenxiBoard,
  districtAt,
  districtTileIds,
  metroStations,
} from "../data/chenxi-board";
import {
  metroDestinations,
  metroFare,
  metroRideBlock,
  rideMetro as rideMetroTo,
  stationName as metroStationName,
} from "./chenxi-metro";
import {
  freshman,
  jobByName,
  jobStatThreshold,
  salaryBase,
  type ChenxiJob,
} from "../data/chenxi-jobs";
import { playerTollMultiplier } from "../data/chenxi-economy";
import { chenxiTileLabels } from "../data/junior";
import { walkStep } from "./board";
import { activeDeity, changeValue, nextDeity } from "./deities";
import { battleDefaults, type Save } from "./saves";
import { battleTuning } from "../data/battle-tuning";
import { stationToll, withDistricts } from "./chenxi-stations";
import {
  applySignboardRoundIncome,
  regenSignboardStations,
} from "./chenxi-signboards";
import { heroMaxHp } from "./chenxi-gear";

import { chenxiLove } from "../data/chenxi-story";
import { evaluateStartPromotion } from "./career-lap";
import { spiritMedicHeal } from "./job-map-skills";
import { spouseSalary } from "./chenxi-love";
import { STAT_LABELS, type Stat } from "./opening";
import { storyDefaults } from "./chenxi-story-schema";
import { shadowDefaults } from "./chenxi-shadow-schema";
import { holdsJob, stockJob } from "./chenxi-perks";
import { chenxiTurnLimit, jobLockAllows } from "./chenxi-ngplus";

export type JobLevel = Save["chenxi"]["jobLevel"];
type Property = Save["chenxi"]["districts"][string];

export { starterBattleDeck } from "./battle-deck";
import { starterBattleDeck } from "./battle-deck";

export const starterMapCards = ["swiftshoes", "shield"] as const;

export function enterChenxi(save: Save): Save {
  if (save.stage === "chenxi") return save;
  const start = {
    ...save,
    stage: "chenxi" as const,
    turn: 0,
    boardTile: chenxiBoard.start,
    previousTile: null,
    nextTile: null,
    examResultPending: false,
    updatedAt: new Date().toISOString(),
    chenxi: {
      ...battleDefaults(),
      hand: [...(save.chenxiStart?.chenxi.hand ?? starterBattleDeck)],
      cardBox: [...(save.chenxiStart?.chenxi.cardBox ?? [])],
      starterDeckGranted: true,
      lifeEffects: { skipTurn: false, doubleSalary: false },
      mapHand: save.chenxiStart
        ? [...save.chenxi.mapHand]
        : [...starterMapCards, ...save.chenxi.mapHand],
      mapCards: mapCardsDefaults(),
      job: freshman,
      jobLevel: 1 as const,
      history: {},
      districts: {},
      clearedGuardians: [],
      debt: 0,
      clues: 0,
      story: storyDefaults(),
      shadow: shadowDefaults(),
      introSeen: false,
      conditionsAnnounced: false,
      lastRerollTurn: null,
      hospitalTurns: 0,
      careerLap: { ...careerLapDefaults(), cashAtLap: save.cash },
      boss: bossDefaults(),
      result: resultDefaults(),
      economy: economyDefaults(),
      stocks: stockDefaults(),
      gameStreak: 0,
      ngPlus: null,
    },
  };
  const {
    stageSnapshots,
    campaign,
    chenxiStart: previousStart,
    ...snapshot
  } = start;
  return {
    ...snapshot,
    stageSnapshots,
    campaign,
    chenxiStart: previousStart ?? snapshot,
  };
}

export function highestJobLevel(save: Save, name: string) {
  return Math.max(
    save.chenxi.history[name] ?? 0,
    name === save.chenxi.job ? save.chenxi.jobLevel : 0,
  );
}

export function jobRestriction(save: Save, job: ChenxiJob) {
  if (!jobLockAllows(save, job)) return "本週目限定職業";
  if (job.tier >= 4) return "之後開放";
  if (save.ending === "universityExamFail" && job.examLocked)
    return "聯考未錄取，此為知識型職業";
  if (job.stats?.some((stat) => save.stats[stat] < jobStatThreshold(job)))
    return "四維尚未達標";
  if (
    job.experience &&
    job.experience.filter(([name, rank]) => highestJobLevel(save, name) >= rank)
      .length < job.required!
  )
    return "前置職級尚未達標";
  return "";
}

export function changeJob(save: Save, job: ChenxiJob): Save {
  const { chenxi } = save;
  if (job.name === chenxi.job || jobRestriction(save, job)) return save;
  const highest = highestJobLevel(save, chenxi.job) as JobLevel;
  return {
    ...save,
    chenxi: {
      ...chenxi,
      job: job.name,
      jobLevel: 1,
      history: { ...chenxi.history, [chenxi.job]: highest },
    },
  };
}

export function salary(save: Save) {
  const { job, jobLevel } = save.chenxi;
  const base = jobSalary(jobByName(job), jobLevel);
  return job !== "助理" && holdsJob(save, "助理")
    ? Math.round(base * 1.1)
    : base;
}

export function jobSalary(job: ChenxiJob, level: JobLevel) {
  return Math.round(
    job.income * level * salaryBase * (job.name === "助理" ? 1.1 : 1),
  );
}

export function paySalary(
  save: Save,
  bonus?: number,
  trackLap = bonus === undefined,
) {
  const { chenxi } = save;
  const doubled = bonus === undefined && chenxi.lifeEffects.doubleSalary;
  const gross =
    bonus ?? salary(save) * (doubled ? lifeEventTuning.salaryMultiplier : 1);
  const multiplier = holdsJob(save, "會計師") ? 1.2 : 1;
  const withheld = Math.min(gross, Math.ceil(chenxi.debt / multiplier));
  const repaid = Math.min(chenxi.debt, Math.floor(withheld * multiplier));
  return {
    gross,
    repaid,
    received: gross - withheld,
    save: {
      ...save,
      cash: save.cash + gross - withheld,
      chenxi: {
        ...chenxi,
        debt: chenxi.debt - repaid,
        lifeEffects: doubled
          ? { ...chenxi.lifeEffects, doubleSalary: false }
          : chenxi.lifeEffects,
        careerLap: trackLap
          ? {
              ...(chenxi.careerLap ?? careerLapDefaults()),
              salary: (chenxi.careerLap?.salary ?? 0) + gross,
            }
          : (chenxi.careerLap ?? careerLapDefaults()),
      },
    },
  };
}

export function promotion(
  save: Save,
  gross: number,
  random = Math.random,
  { majorBonus = false } = {},
) {
  const up = majorBonus ? majorTuning.promotionUp : 0.5;
  const stay = majorBonus ? majorTuning.promotionStay : 0.8;
  const draw = random();
  const { jobLevel } = save.chenxi;
  if (draw < up && jobLevel === 3) {
    const bonus = paySalary(save, gross);
    return { save: bonus.save, result: "bonus" as const, bonus };
  }
  const level = Math.min(
    3,
    Math.max(1, jobLevel + (draw < up ? 1 : draw < stay ? 0 : -1)),
  ) as JobLevel;
  const result: "up" | "down" | "same" =
    level > jobLevel ? "up" : level < jobLevel ? "down" : "same";
  const { chenxi } = save;
  const history =
    result === "down"
      ? {
          ...chenxi.history,
          [chenxi.job]: Math.max(
            chenxi.history[chenxi.job] ?? 0,
            jobLevel,
          ) as JobLevel,
        }
      : chenxi.history;
  return {
    save: { ...save, chenxi: { ...chenxi, jobLevel: level, history } },
    result,
  };
}

export function propertyCost(save: Save, tile: number) {
  const district = districtAt(tile);
  const property = save.chenxi.districts[tile];
  if (
    !district ||
    (property && (property.owner !== "player" || property.level === 3))
  )
    return null;
  return (
    district.price *
    (property
      ? holdsJob(save, "工程師")
        ? 0.8
        : holdsJob(save, "工程助理")
          ? 0.9
          : 1
      : 1)
  );
}

export function invest(save: Save, tile: number): Save {
  const price = propertyCost(save, tile);
  if (price === null || save.cash < price) return save;
  const current = save.chenxi.districts[tile];
  const property = {
    owner: "player",
    invested: (current?.invested ?? 0) + price,
    level: ((current?.level ?? 0) + 1) as JobLevel,
  };
  const updated = {
    ...save,
    cash: save.cash - price,
    chenxi: {
      ...save.chenxi,
      districts: { ...save.chenxi.districts, [tile]: property },
    },
  };
  return current ? onDistrictUpgraded(updated, tile) : updated;
}

export const onDistrictUpgraded = boostDistrictStock;

export function toll(
  save: Save,
  tile: number,
  ownerJob?: string,
  payerJob?: string,
) {
  const property = save.chenxi.districts[tile];
  if (!property || closedDistrict(save, tile)) return 0;
  const monopoly = districtAt(tile)?.tiles.every(
    (id) => save.chenxi.districts[id]?.owner === property.owner,
  );
  ownerJob ??=
    property.owner === "player"
      ? holdsJob(save, "律師")
        ? "律師"
        : holdsJob(save, "倉管")
          ? "倉管"
          : save.chenxi.job
      : undefined;
  payerJob ??=
    property.owner !== "player"
      ? holdsJob(save, "房仲")
        ? "房仲"
        : save.chenxi.job
      : undefined;
  const ownerBonus = ownerJob === "律師" ? 1.5 : ownerJob === "倉管" ? 1.1 : 1;
  const districtToll = Math.round(
    property.invested *
      [0.2, 0.4, 0.8][property.level - 1] *
      (monopoly ? 2 : 1) *
      ownerBonus *
      (payerJob === "房仲" ? 0.5 : 1),
  );
  const multiplier = property.owner === "player" ? playerTollMultiplier : 1;
  return districtToll * multiplier + stationToll(save, tile);
}

export function sellStockForToll(save: Save, amount: number): Save {
  if (!save.chenxi.story.awakened || save.cash >= amount) return save;
  const { tradeUnit } = chenxiStocks;
  for (const id of stocksByPlayerValue(save)) {
    const { player, price } = save.chenxi.stocks.market[id];
    if (!player) continue;
    const shortfall = amount - save.cash;
    let shares = Math.min(tradeUnit, player);
    while (
      shares < player &&
      stockTradeValue(price, shares, stockJob(save), "sell") < shortfall
    )
      shares = Math.min(shares + tradeUnit, player);
    save = sellStock(save, id, shares);
    if (save.cash >= amount) break;
  }
  return save;
}

export function payToll(save: Save, amount: number): Save {
  if (save.cash < amount) save = sellStockForToll(save, amount);
  const districts = { ...save.chenxi.districts };
  let { cash } = save;
  const available = Object.entries(districts)
    .filter(([, property]) => property.owner === "player")
    .sort(([, a], [, b]) => a.invested - b.invested);
  for (const [tile, property] of available) {
    if (cash >= amount) break;
    cash += property.invested;
    delete districts[tile];
  }
  save = withDistricts(save, districts);
  return {
    ...save,
    cash: Math.max(0, cash - amount),
    chenxi: {
      ...save.chenxi,
      districts,
      debt: save.chenxi.debt + Math.max(0, amount - cash),
    },
  };
}

export function forcedPurchase(
  property: Property,
  buyer: string,
  cash: number,
  lawyerLetter: boolean,
) {
  const price = property.invested * 2;
  if (property.owner === buyer || lawyerLetter || cash < price)
    return { property, price: 0 };
  return { property: { ...property, owner: buyer, invested: price }, price };
}

export const rivalOwner = "shadow";

export function districtOwnerName(owner: string): string {
  if (owner === "player") return "你";
  return owner === rivalOwner ? "影" : owner;
}

export function rivalToll(save: Save, tile: number, ownerJob?: string) {
  const property = save.chenxi.districts[tile];
  const amount =
    property && property.owner !== "player"
      ? toll(save, tile, ownerJob, save.chenxi.job)
      : 0;
  return districtCharge(save, tile, "player", amount);
}

export function settleRivalToll(
  save: Save,
  tile: number,
  ownerJob?: string,
  defendedAmount?: number,
) {
  const property = save.chenxi.districts[tile];
  const charge = rivalToll(save, tile, ownerJob);
  const amount = defendedAmount ?? charge.amount;
  save = charge.save;
  const { dividend } = amount
    ? tollDividend(save, tile, amount, property!.owner)
    : { dividend: 0 };
  const settled = amount ? payToll(save, amount) : save;
  const stockSales = stocksByPlayerValue(save).flatMap((id) => {
    const { player, price } = save.chenxi.stocks.market[id];
    const shares = player - settled.chenxi.stocks.market[id].player;
    return shares
      ? [
          {
            id,
            shares,
            proceeds: stockTradeValue(price, shares, stockJob(save), "sell"),
          },
        ]
      : [];
  });
  const soldTiles = Object.entries(save.chenxi.districts)
    .filter(
      ([id, property]) =>
        property.owner === "player" && !settled.chenxi.districts[id],
    )
    .sort(([, a], [, b]) => a.invested - b.invested)
    .map(([id]) => Number(id));
  return {
    save: dividend ? { ...settled, cash: settled.cash + dividend } : settled,
    amount,
    dividend,
    ownerIncome: amount - dividend,
    stockSales,
    soldTiles,
    debtAdded: settled.chenxi.debt - save.chenxi.debt,
  };
}

export function buyOutRival(save: Save, tile: number, lawyerLetter = false) {
  const current = save.chenxi.districts[tile];
  if (!current) return null;
  const { property, price } = forcedPurchase(
    current,
    "player",
    save.cash,
    lawyerLetter,
  );
  if (property === current) return null;
  return {
    price,
    save: withDistricts(
      { ...save, cash: save.cash - price },
      { ...save.chenxi.districts, [tile]: property },
    ),
  };
}

// 之後由影的現金帳戶接手：過路費與強制收購款都歸原持有者。
export const onRivalPaid = (_owner: string, _amount: number): void => {};

export function chenxiStep(save: Save, steps: number, random = Math.random) {
  const move = walkStep(chenxiBoard, save, steps);
  const reward =
    move.save.boardTile === chenxiBoard.start && holdsJob(save, "創業家")
      ? salary(save) / 2
      : 0;
  const atStart = move.save.boardTile === chenxiBoard.start;
  const { chenxi, beastLevelUps, stationLevelUps } = atStart
    ? growBeastsAtStart(move.save)
    : { chenxi: move.save.chenxi, beastLevelUps: [], stationLevelUps: [] };
  const spouseBonus =
    move.save.boardTile === chenxiBoard.start && save.spouse
      ? chenxiLove.spouseStat
      : 0;
  let updated: Save = { ...move.save, chenxi, cash: save.cash + reward };
  if (spouseBonus) {
    for (const stat of Object.keys(STAT_LABELS) as Stat[])
      updated = changeValue(updated, stat, spouseBonus).save;
  }
  const card = atStart ? drawMapCard(random, true) : null;
  if (card) updated = grantCard(updated, { kind: "map", id: card });
  const promotion = atStart ? evaluateStartPromotion(updated) : null;
  if (promotion) updated = promotion.save;
  return {
    ...move,
    reward,
    spouseBonus,
    beastLevelUps,
    stationLevelUps,
    card,
    promotion,
    save: updated,
  };
}

export {
  metroDestinations,
  metroFare,
  metroRideBlock,
  rideMetroTo as rideMetro,
};
export function metroDestination(tile: number) {
  return tile === 9 ? 37 : tile === 37 ? 9 : null;
}
export const stationName = (tile: number) =>
  metroStationName(tile) ?? metroStations[tile as keyof typeof metroStations];
export const ownedDistricts = (save: Save) =>
  districtTileIds.filter((id) => save.chenxi.districts[id]?.owner === "player")
    .length;
export const ownedBeastLots = (save: Save) =>
  districtTileIds.filter(
    (id) => save.chenxi.economy?.lots[id]?.owner === "player",
  ).length;
export const progress = (save: Save) => [
  {
    label: "職級",
    value: Math.max(
      save.chenxi.jobLevel,
      ...Object.values(save.chenxi.history).map((level) => level ?? 0),
    ),
    target: 2,
  },
  { label: "街區", value: ownedDistricts(save), target: 3 },
  { label: "父親線索", value: save.chenxi.clues, target: 3 },
];
export const canRollChenxi = (save: Save) => save.turn < chenxiTurnLimit(save);
export function finishChenxiTurn(save: Save): Save {
  if (!canRollChenxi(save)) return save;
  const restored = applySignboardRoundIncome(regenSignboardStations(save));
  const medicHeal = spiritMedicHeal(restored)
    ? Math.min(
        heroMaxHp(restored),
        (restored.chenxi.hp ?? heroMaxHp(restored)) +
          Math.ceil(heroMaxHp(restored) * 0.1),
      )
    : null;
  return {
    ...restored,
    turn: restored.turn + 1,
    cash: restored.cash + spouseSalary(restored),
    chenxi: {
      ...restored.chenxi,
      hp: medicHeal ?? turnHp(restored),
      mapCards: { ...restored.chenxi.mapCards, armed: null, extraRoll: false },
    },
    deity:
      activeDeity(restored)?.id === "lost-envoy"
        ? nextDeity(restored)
        : restored.deity,
    updatedAt: new Date().toISOString(),
  };
}

function turnHp(save: Save) {
  if (save.boardTile === chenxiBoard.start || save.chenxi.hp === null)
    return null;
  const limit = heroMaxHp(save);
  return Math.min(
    limit,
    save.chenxi.hp + Math.ceil(limit * battleTuning.turnRecovery),
  );
}

export function stubNotice(tile: number) {
  const kind = chenxiBoard.tiles[tile].kind;
  if (
    kind === "start" ||
    kind === "job" ||
    kind === "district" ||
    kind === "card" ||
    kind === "battle" ||
    kind === "metro"
  )
    return "";
  return `${kind === "story" ? "主線故事" : kind === "game" ? "小遊戲" : chenxiTileLabels[kind]}之後開放`;
}
