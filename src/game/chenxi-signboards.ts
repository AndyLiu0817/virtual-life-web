import { beastStats } from "../data/beasts";
import { districtAt, districts } from "../data/chenxi-board";
import {
  chenxiLots,
  districtElements,
  signboardCost,
} from "../data/chenxi-lots";
import { stocks } from "../data/chenxi-stocks";
import { wildBeastEnemy } from "./battle";
import { withEconomy } from "./chenxi-gear";
import type { Save } from "./saves";

export const districtByName = (name: string) =>
  districts.find((district) => district.name === name);

export function ownsWholeDistrict(save: Save, name: string, owner: string) {
  const district = districtByName(name);
  return (
    !!district &&
    district.tiles.every((tile) => save.chenxi.districts[tile]?.owner === owner)
  );
}

export function signboardOf(save: Save, tile: number) {
  const district = districtAt(tile);
  return district ? save.chenxi.economy.signboards?.[district.name] : undefined;
}

export function playerSignboardElements(save: Save) {
  return new Set(
    Object.entries(save.chenxi.economy.signboards ?? {})
      .filter(([, board]) => board.owner === "player")
      .map(([name]) => districtElements[name as keyof typeof districtElements])
      .filter(Boolean),
  );
}

export function signboardCardMultiplier(save: Save, element?: string) {
  return element && playerSignboardElements(save).has(element as never)
    ? chenxiLots.signboardCardBoost
    : 1;
}

export function canBuildSignboard(save: Save, tile: number, owner = "player") {
  const district = districtAt(tile);
  if (!district || save.chenxi.economy.signboards?.[district.name])
    return false;
  return ownsWholeDistrict(save, district.name, owner);
}

export function buildSignboard(
  save: Save,
  tile: number,
  owner: "player" | "shadow" = "player",
): Save {
  const district = districtAt(tile);
  if (!district || !canBuildSignboard(save, tile, owner)) return save;
  const cost = signboardCost(district.price);
  const cash = owner === "player" ? save.cash : save.chenxi.shadow.cash;
  if (cash < cost) return save;
  const economy = {
    ...save.chenxi.economy,
    signboards: {
      ...(save.chenxi.economy.signboards ?? {}),
      [district.name]: { owner, invested: cost },
    },
  };
  const updated = withEconomy(
    owner === "player" ? { ...save, cash: save.cash - cost } : save,
    economy,
  );
  return owner === "shadow"
    ? {
        ...updated,
        chenxi: {
          ...updated.chenxi,
          shadow: { ...updated.chenxi.shadow, cash: cash - cost },
        },
      }
    : updated;
}

export function dropBrokenSignboards(save: Save): Save {
  const signboards = { ...(save.chenxi.economy.signboards ?? {}) };
  let changed = false;
  for (const [name, board] of Object.entries(signboards)) {
    if (!ownsWholeDistrict(save, name, board.owner)) {
      delete signboards[name];
      changed = true;
    }
  }
  return changed
    ? withEconomy(save, { ...save.chenxi.economy, signboards })
    : save;
}

export function lotMaxHp(lot: { species: string; level: number }) {
  return wildBeastEnemy(lot.species as never, lot.level, true).hp;
}

export function stationedHp(lot: {
  species: string;
  level: number;
  hp?: number | null;
}) {
  const max = lotMaxHp(lot);
  return lot.hp == null ? max : Math.min(lot.hp, max);
}

export function regenSignboardStations(save: Save): Save {
  const lots = { ...save.chenxi.economy.lots };
  let changed = false;
  for (const [tile, lot] of Object.entries(lots)) {
    const board = signboardOf(save, Number(tile));
    if (!board || board.owner !== lot.owner) continue;
    const max = lotMaxHp(lot);
    const current = stationedHp(lot);
    const next = Math.min(
      max,
      current + Math.ceil(max * chenxiLots.signboardRegen),
    );
    const hp = next >= max ? null : next;
    if (hp !== (lot.hp ?? null)) {
      lots[Number(tile)] = { ...lot, hp };
      changed = true;
    }
  }
  return changed ? withEconomy(save, { ...save.chenxi.economy, lots }) : save;
}

export function signboardShareIncome(save: Save, owner: "player" | "shadow") {
  let income = 0;
  for (const [name, board] of Object.entries(
    save.chenxi.economy.signboards ?? {},
  )) {
    if (board.owner !== owner) continue;
    const stock = stocks.find((entry) => entry.name === name);
    if (!stock) continue;
    const { player, shadow, price } = save.chenxi.stocks.market[stock.id];
    const shares = owner === "player" ? player : shadow;
    income += Math.round(price * shares * chenxiLots.signboardShareRate);
  }
  return income;
}

export function applySignboardRoundIncome(save: Save): Save {
  if (!save.chenxi.story.awakened) return save;
  const playerGain = signboardShareIncome(save, "player");
  const shadowGain = signboardShareIncome(save, "shadow");
  if (!playerGain && !shadowGain) return save;
  return {
    ...save,
    cash: save.cash + playerGain,
    chenxi: {
      ...save.chenxi,
      shadow: {
        ...save.chenxi.shadow,
        cash: save.chenxi.shadow.cash + shadowGain,
      },
    },
  };
}

export function persistStationHp(save: Save, tile: number, hp: number): Save {
  const lot = save.chenxi.economy.lots[tile];
  if (!lot) return save;
  const max = lotMaxHp(lot);
  const next = Math.max(0, Math.min(hp, max));
  return withEconomy(save, {
    ...save.chenxi.economy,
    lots: {
      ...save.chenxi.economy.lots,
      [tile]: { ...lot, hp: next >= max ? null : next },
    },
  });
}

export const stationBeastName = (lot: { species: string; level: number }) =>
  beastStats(lot.species as never, lot.level).name;
