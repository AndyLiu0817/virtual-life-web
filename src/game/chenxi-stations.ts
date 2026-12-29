import { isBeastId } from "../data/beasts";
import { districtAt } from "../data/chenxi-board";
import { careerTuning } from "../data/career-tuning";
import { chenxiStation, playerTollMultiplier } from "../data/chenxi-economy";
import {
  getParty,
  ownedBeasts,
  releaseBeastGear,
  withParty,
} from "./beast-party";
import { isPartyBeast, type StoredBeast } from "./beast-party-schema";
import { withEconomy } from "./chenxi-gear";
import { dropBrokenSignboards } from "./chenxi-signboards";
import { battleTuning } from "../data/battle-tuning";
import { chenxiLots, stationInvestCost } from "../data/chenxi-lots";
import { levelUpBeast } from "./beast-growth";
import type { Save } from "./saves";

export function stationedBeast(save: Save, tile: number) {
  const station = save.chenxi.economy.lots[tile];
  return districtAt(tile) &&
    station?.owner === save.chenxi.districts[tile]?.owner
    ? station
    : undefined;
}

export function stationToll(save: Save, tile: number) {
  const station = stationedBeast(save, tile);
  if (!station) return 0;
  const multiplier = station.owner === "player" ? playerTollMultiplier : 1;
  const guard =
    station.owner === "player" && save.chenxi.job === "靈域守"
      ? careerTuning.spiritGuardStation
      : 1;
  return Math.round(
    station.level * chenxiStation.tollPerLevel * multiplier * guard,
  );
}

export const stationValue = ({ level }: Pick<StoredBeast, "level">) =>
  level * chenxiStation.valuePerLevel;

const stored = ({ id, species, level, xp }: StoredBeast): StoredBeast => ({
  id,
  species,
  level,
  xp,
});

export function stationCandidates(save: Save, tile: number) {
  if (
    !districtAt(tile) ||
    save.chenxi.districts[tile]?.owner !== "player" ||
    save.chenxi.boss.battle
  )
    return [];
  const party = getParty(save.chenxi);
  const current = stationedBeast(save, tile);
  return ownedBeasts(save).filter(
    ({ beast, where }) =>
      beast.species !== "xishu" &&
      isBeastId(beast.species) &&
      (where === "house" ||
        (where === "party" &&
          (party.length > 1 || (current && isPartyBeast(current))))),
  );
}

export function stationBeast(save: Save, tile: number, beastId: string): Save {
  const candidate = stationCandidates(save, tile).find(
    ({ beast }) => beast.id === beastId,
  );
  if (!candidate) return save;
  const current = stationedBeast(save, tile);
  const replaced = current && stored(current);
  const economy = releaseBeastGear(save.chenxi.economy, beastId);
  if (candidate.where === "party") {
    save = withParty(
      save,
      getParty(save.chenxi).flatMap((member) =>
        member.id !== beastId
          ? [member]
          : replaced && isPartyBeast(replaced)
            ? [replaced]
            : [],
      ),
    );
  }
  return withEconomy(save, {
    ...economy,
    beastHouse: economy.beastHouse.flatMap((member) =>
      member.id !== beastId ? [member] : replaced ? [replaced] : [],
    ),
    lots: {
      ...economy.lots,
      [tile]: { ...stored(candidate.beast), owner: "player", invested: 0 },
    },
  });
}

export function releaseStation(
  save: Save,
  tile: number,
  returnToHouse = true,
): Save {
  const current = save.chenxi.economy.lots[tile];
  if (!current) return save;
  const economy = releaseBeastGear(save.chenxi.economy, current.id);
  const lots = { ...economy.lots };
  delete lots[tile];
  return withEconomy(save, {
    ...economy,
    lots,
    beastHouse:
      current.owner === "player" && returnToHouse
        ? [...economy.beastHouse, stored(current)]
        : economy.beastHouse,
  });
}

export function withDistricts(
  save: Save,
  districts: Save["chenxi"]["districts"],
): Save {
  for (const tile of Object.keys(save.chenxi.economy.lots)) {
    if (save.chenxi.districts[tile]?.owner !== districts[tile]?.owner)
      save = releaseStation(save, Number(tile));
  }
  return dropBrokenSignboards({
    ...save,
    chenxi: { ...save.chenxi, districts },
  });
}

export function stationInvestOffer(save: Save, tile: number) {
  const station = stationedBeast(save, tile);
  if (
    !station ||
    station.owner !== "player" ||
    save.chenxi.districts[tile]?.owner !== "player" ||
    station.level >= battleTuning.maxBeastLevel
  )
    return null;
  const levels = Math.min(
    chenxiLots.investLevels,
    battleTuning.maxBeastLevel - station.level,
  );
  return { station, levels, cost: stationInvestCost(station.level) };
}

export function investStationBeast(save: Save, tile: number): Save {
  const offer = stationInvestOffer(save, tile);
  if (!offer || save.cash < offer.cost) return save;
  const grown = levelUpBeast(offer.station, offer.levels);
  return withEconomy(
    { ...save, cash: save.cash - offer.cost },
    {
      ...save.chenxi.economy,
      lots: {
        ...save.chenxi.economy.lots,
        [tile]: {
          ...grown.beast,
          owner: "player",
          invested: offer.station.invested + offer.cost,
          ...(offer.station.hp != null ? { hp: offer.station.hp } : {}),
        },
      },
    },
  );
}
