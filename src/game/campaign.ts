import { getParty, ownedBeasts } from "./beast-party";
import { ratingTable } from "../data/boss-tuning";
import type { ChenxiRating } from "./boss-schema";
import { stationValue } from "./chenxi-stations";
import { mainlineFlags } from "./chenxi-mainline";
import { stockIds } from "../data/chenxi-stocks";
import type { Save } from "./saves";

const properties = (save: Save) => ({
  districts: Object.values(save.chenxi.districts).filter(
    ({ owner }) => owner === "player",
  ),
  lots: Object.values(save.chenxi.economy.lots).filter(
    ({ owner }) => owner === "player",
  ),
});

export function endingFlags(save: Save) {
  const { policeChoice, gangChoice, familyChoice, shadowWins } =
    mainlineFlags(save);
  return {
    police: policeChoice,
    gang: gangChoice,
    family: familyChoice,
    shadowWins,
    shadowWavered: save.chenxi.shadow.wavered,
  };
}

export function stockValue(save: Save) {
  return stockIds.reduce((value, id) => {
    const { player, price } = save.chenxi.stocks.market[id];
    return value + player * price;
  }, 0);
}

export function totalAssets(save: Save) {
  const { districts, lots } = properties(save);
  return (
    save.cash +
    districts.reduce((value, { invested }) => value + invested, 0) +
    lots.reduce((value, lot) => value + stationValue(lot) + lot.invested, 0) +
    Object.values(save.chenxi.economy.signboards ?? {})
      .filter(({ owner }) => owner === "player")
      .reduce((value, { invested }) => value + invested, 0) +
    stockValue(save)
  );
}

export function carryOver(save: Save) {
  const { economy, hand, job, jobLevel } = save.chenxi;
  const party = getParty(save.chenxi).map((beast) => ({ ...beast }));
  const beastHouse = ownedBeasts(save).flatMap(
    ({ beast: { id, species, level, xp }, where }) =>
      where === "party" ? [] : [{ id, species, level, xp }],
  );
  return {
    stats: { ...save.stats },
    cash: totalAssets(save),
    job,
    jobLevel,
    cards: [...save.cards],
    hand: [...hand],
    items: { ...economy.items },
    gear: structuredClone(economy.gear),
    beasts: [...party, ...beastHouse],
    party,
    beastHouse,
    spouse: save.spouse,
    flags: endingFlags(save),
  };
}

export function scoreRating(
  metrics: Omit<ChenxiRating, "grade" | "points" | "score">,
) {
  const keys = ["turn", "assets", "jobLevel", "caught", "wins"] as const;
  return Object.fromEntries(
    keys.map((key) => [
      key,
      ratingTable[key].find(([threshold]) =>
        key === "turn" ? metrics[key] <= threshold : metrics[key] >= threshold,
      )?.[1] ?? 0,
    ]),
  ) as Record<(typeof keys)[number], number>;
}

export function gradeRating(score: number) {
  const [, grade, points] = ratingTable.grades.find(([min]) => score >= min)!;
  return { grade, points };
}

export function chenxiRating(save: Save): ChenxiRating {
  const { jobLevel, battles } = save.chenxi;
  const metrics = {
    turn: save.turn,
    assets: totalAssets(save),
    jobLevel,
    caught: ownedBeasts(save).length,
    wins: battles.wins,
  };
  const score = Object.values(scoreRating(metrics)).reduce(
    (sum, points) => sum + points,
    0,
  );
  return { ...metrics, score, ...gradeRating(score) };
}

export function recordChenxiRating(save: Save, rating: ChenxiRating) {
  const previous = save.campaign.ratings.chenxi;
  return previous && previous.points >= rating.points
    ? save
    : {
        ...save,
        campaign: {
          ...save.campaign,
          ratings: { ...save.campaign.ratings, chenxi: rating },
        },
      };
}
