import { drawLifeEvent, type LifeEventResult } from "./chenxi-life-events";
import { lifeEventTuning } from "../data/chenxi-life-events";
import {
  planShadowCard as chooseShadowCard,
  shopForShadow,
  type ShadowMove,
} from "./shadow-card-plan";
import { reverseChenxiStep } from "./chenxi-map-cards";
import {
  cardHand,
  consumeCard,
  defendPayment,
  districtCharge,
  logCard,
  thaw,
} from "./map-card-state";
import { drawMapCard } from "./card-draw";
import { mintBeast } from "./beast-party";
import { beastStats } from "../data/beasts";
import { battleTuning } from "../data/battle-tuning";
import { chenxiBoard, districtAt, districtLabel } from "../data/chenxi-board";
import { jobByName, salaryBase } from "../data/chenxi-jobs";
import { chenxiMainline } from "../data/chenxi-mainline";
import { rivalPersonality } from "./chenxi-rival";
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
import { stationToll, withDistricts } from "./chenxi-stations";
import { growStationedBeasts, levelUpBeast } from "./beast-growth";
import { buildSignboard, canBuildSignboard } from "./chenxi-signboards";
import {
  chenxiLots,
  signboardCost,
  stationInvestCost,
} from "../data/chenxi-lots";
import { securityCountersBuyout } from "./job-map-skills";
import { withEconomy } from "./chenxi-gear";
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
      withDistricts({ ...save, cash: save.cash + paid - dividend }, districts),
      { cash: cash - paid + dividend },
    ),
  };
}

const canBuyOut = (save: Save, price: number, random: () => number) => {
  const style = rivalPersonality(save);
  return (
    save.chenxi.shadow.cash - price >= style.buyoutReserve &&
    random() < style.buyoutChance
  );
};

type ShadowBuyout = {
  tile: number;
  card: "lawyer";
  name: string;
  price: number;
};
type ShadowLanding = {
  save: Save;
  notice?: string;
  buyout?: { name: string; price: number };
  pending?: ShadowBuyout;
  lifeEvent?: LifeEventResult;
  defenses?: ("waiver" | "insurance")[];
  counter?: string;
};

export function completeShadowBuyout(
  save: Save,
  pending: ShadowBuyout,
  use: boolean,
): ShadowLanding {
  const { tile, card, name, price } = pending;
  const { chenxi } = save;
  const blocked = use && cardHand(save, "player").includes(card);
  const property = chenxi.districts[tile];
  if (property?.owner !== "player") return { save };
  const purchase = forcedPurchase(
    property,
    rivalOwner,
    chenxi.shadow.cash,
    blocked,
  );
  if (blocked) return { save: consumeCard(save, "player", card) };
  if (!purchase.price || purchase.price !== price) return { save };
  if (securityCountersBuyout(save))
    return {
      save,
      counter: `保全反擊，守住了${name}。`,
    };
  save = withDistricts(save, {
    ...chenxi.districts,
    [tile]: purchase.property,
  });
  return manageShadowLot(
    stationShadowBeast(
      {
        save: withShadow(
          { ...save, cash: save.cash + price },
          { cash: chenxi.shadow.cash - price },
        ),
        buyout: { name, price },
      },
      tile,
    ),
    tile,
  );
}

function offerBuyout(save: Save, pending: ShadowBuyout, ask: boolean) {
  if (ask && cardHand(save, "player").includes(pending.card))
    return { save, pending };
  return completeShadowBuyout(save, pending, false);
}

function goodDistrict(save: Save, tile: number, cash: number) {
  const district = districtAt(tile);
  if (!district) return false;
  const { districts } = save.chenxi;
  const property = districts[tile];
  if (property && (property.owner !== rivalOwner || property.level === 3))
    return false;
  const owned = district.tiles.filter(
    (id) => districts[id]?.owner === rivalOwner,
  ).length;
  const style = rivalPersonality(save);
  const reserve = property
    ? owned === district.tiles.length
      ? style.reserve
      : style.buildReserve
    : owned
      ? 0
      : style.reserve;
  return cash - district.price >= reserve;
}

export function planShadowCard(
  save: Save,
  random = Math.random,
  dice?: () => number[],
) {
  return chooseShadowCard(save, random, goodDistrict, dice);
}

function districtLanding(
  save: Save,
  tile: number,
  random: () => number,
  ask: boolean,
): ShadowLanding {
  const district = districtAt(tile)!;
  const { districts, shadow } = save.chenxi;
  const property = districts[tile];
  const name = districtLabel(tile);
  if (property?.owner === "player") {
    const charge = districtCharge(
      save,
      tile,
      "shadow",
      toll(save, tile, undefined, shadow.job),
    );
    const waiver = defendPayment(
      charge.save,
      "shadow",
      charge.amount,
      "waiver",
    );
    const insurance = defendPayment(
      waiver.save,
      "shadow",
      waiver.amount,
      "insurance",
    );
    const defenses: ShadowLanding["defenses"] = waiver.used
      ? ["waiver"]
      : insurance.used
        ? ["insurance"]
        : [];
    const payment = insurance.amount
      ? payPlayer(insurance.save, insurance.amount, tile)
      : { save: insurance.save, paid: 0, dividend: 0 };
    save = payment.save;
    const station = stationToll(save, tile);
    const stationText = station ? `（含駐守靈獸 ${chenxiMoney(station)}）` : "";
    const notice = payment.dividend
      ? `影付給你過路費 ${chenxiMoney(payment.paid)}${stationText}（大股東影分走 ${chenxiMoney(payment.dividend)}）。`
      : `影付給你過路費 ${chenxiMoney(payment.paid)}${stationText}。`;
    const price = property.invested * 2;
    if (!canBuyOut(save, price, random)) return { save, notice, defenses };
    const buyout = offerBuyout(
      save,
      { tile, name, price, card: "lawyer" },
      ask,
    );
    return { ...buyout, notice: notice + (buyout.notice ?? ""), defenses };
  }
  if (!goodDistrict(save, tile, shadow.cash))
    return manageShadowLot(stationShadowBeast({ save }, tile), tile);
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
  return manageShadowLot(
    stationShadowBeast(
      {
        save: property ? onDistrictUpgraded(updated, tile) : updated,
        notice: property ? `影加蓋了${name}。` : `影買下${name}。`,
      },
      tile,
    ),
    tile,
  );
}

function jobLanding(save: Save, random: () => number) {
  const { shadow } = save.chenxi;
  const baseGross = Math.round(
    jobByName(shadow.job).income * shadow.jobLevel * salaryBase,
  );
  const gross =
    baseGross * (shadow.doubleSalary ? lifeEventTuning.salaryMultiplier : 1);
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
    baseGross,
    random,
  ).save;
  return {
    save: withShadow(save, {
      cash: promoted.cash,
      doubleSalary: false,
      job: shadow.jobLevel === 3 && career ? career : shadow.job,
      jobLevel: shadow.jobLevel === 3 && career ? 1 : promoted.chenxi.jobLevel,
    }),
    notice: "影領了薪水。",
  };
}

function stationShadowBeast(
  result: ShadowLanding,
  tile: number,
): ShadowLanding {
  const { save, notice } = result;
  const { story, districts, economy } = save.chenxi;
  if (
    !story.awakened ||
    districts[tile]?.owner !== rivalOwner ||
    economy.lots[tile]
  )
    return result;
  const level = Math.max(1, shadowLevel(save.turn) + config.lotLevelOffset);
  const minted = mintBeast(save, config.lotBeast, level);
  return {
    ...result,
    save: withEconomy(minted.save, {
      ...economy,
      lots: {
        ...economy.lots,
        [tile]: { ...minted.beast, owner: rivalOwner, invested: 0 },
      },
    }),
    notice: `${notice ?? ""}影在${districtLabel(tile)}派駐了靈獸。`,
  };
}

function manageShadowLot(result: ShadowLanding, tile: number): ShadowLanding {
  let { save, notice } = result;
  const lot = save.chenxi.economy.lots[tile];
  if (lot?.owner === rivalOwner) {
    const cost =
      lot.level < battleTuning.maxBeastLevel
        ? stationInvestCost(lot.level)
        : null;
    if (cost !== null && save.chenxi.shadow.cash - cost >= config.reserve) {
      const grown = levelUpBeast(lot, chenxiLots.investLevels);
      save = withShadow(
        withEconomy(save, {
          ...save.chenxi.economy,
          lots: {
            ...save.chenxi.economy.lots,
            [tile]: { ...grown.beast, invested: lot.invested + cost },
          },
        }),
        { cash: save.chenxi.shadow.cash - cost },
      );
      notice = `${notice ?? ""}影投資了駐守靈獸。`;
    }
  }
  const district = districtAt(tile);
  if (
    district &&
    canBuildSignboard(save, tile, rivalOwner) &&
    save.chenxi.shadow.cash - signboardCost(district.price) >= config.reserve
  ) {
    save = buildSignboard(save, tile, "shadow");
    notice = `${notice ?? ""}影在${district.name}蓋了招牌店。`;
  }
  return { ...result, save, notice };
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

export function shadowTurn(
  save: Save,
  dice?: number[],
  random = Math.random,
  options: { cardPlay?: ShadowMove; askBuyout?: boolean } = {},
) {
  if (!save.chenxi.shadow.active || !canRollChenxi(save)) return null;
  const { skipTurn, frozen } = save.chenxi.shadow;
  if (skipTurn || frozen) {
    return {
      save: skipTurn
        ? withShadow(save, { skipTurn: false })
        : thaw(save, "shadow"),
      dice: [],
      path: [save.chenxi.shadow.tile],
      notice: skipTurn
        ? "睡過頭的早晨・這回合暫停"
        : "影被凍結了，這回合沒有動作",
      duel: false,
      rested: true,
    } as ShadowLanding & {
      dice: number[];
      path: number[];
      duel: boolean;
      rested: boolean;
    };
  }
  const { cardPlay } = options;
  if (cardPlay) {
    save = consumeCard(save, "shadow", cardPlay.id);
    save = logCard(
      withShadow(save, { usedTurn: save.turn }),
      "shadow",
      cardPlay.id,
    );
  }
  const values = cardPlay?.dice ?? dice ?? rollDice(2, random);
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
    let steps =
      cardPlay?.steps ?? values.reduce((sum, value) => sum + value, 0);
    steps > 0;
    steps--
  ) {
    if (cardPlay?.id === "backtrack") {
      walker = reverseChenxiStep(walker, steps).save;
      path.push(walker.boardTile);
      continue;
    }
    const choices = directions(chenxiBoard, walker);
    walker.nextTile =
      choices.length > 1
        ? choices[Math.floor(random() * choices.length)]
        : choices[0];
    walker = walkStep(chenxiBoard, walker, steps).save;
    path.push(walker.boardTile);
    if (walker.boardTile === chenxiBoard.start) {
      mapHand.push(drawMapCard(random, true));
      walker = {
        ...walker,
        chenxi: growStationedBeasts(walker, rivalOwner).chenxi,
      };
    }
  }
  const tile = walker.boardTile;
  save = withShadow(
    { ...save, chenxi: walker.chenxi },
    {
      cash: walker.cash,
      tile,
      previousTile: walker.previousTile,
    },
  );
  const kind = chenxiBoard.tiles[tile].kind;
  if (kind === "card") mapHand.push(drawMapCard(random));
  save = withShadow(save, { mapHand });
  let result: ShadowLanding;
  if (kind === "district")
    result = districtLanding(save, tile, random, !!options.askBuyout);
  else if (kind === "job") result = jobLanding(save, random);
  else if (kind === "event") {
    const lifeEvent = drawLifeEvent(save, "shadow", random);
    result = { save: lifeEvent.save, lifeEvent };
  } else {
    const purchase = kind === "shop" ? shopForShadow(save, random) : null;
    result = purchase
      ? {
          save: withShadow(save, {
            cash: save.chenxi.shadow.cash - purchase.price,
            mapHand: [...save.chenxi.shadow.mapHand, purchase.id],
          }),
        }
      : { save };
  }
  const settled = withShadow(result.save, { lost: false });
  return {
    ...result,
    save: settled,
    dice: values,
    path,
    duel: settled.chenxi.shadow.tile === tile && canDuelShadow(settled),
    rested: false,
  };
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
    // 影沿用對決等級曲線，第二階段較短，且本人沒有靈獸屬性。
    owner: {
      name: "影",
      level,
      hp: Math.max(36, Math.round(stats.hp * scale.hp * 0.65)),
      attack: Math.round(stats.attack * scale.attack * 0.9),
      defense: Math.round(stats.defense * scale.defense * 0.8),
      speed: Math.round(stats.speed * scale.speed * 0.9),
    },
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
