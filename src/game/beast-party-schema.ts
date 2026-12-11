import { z } from "zod";
import { isBeastId, isPlayerBeast, type BeastId } from "../data/beasts";
import { partyTuning } from "../data/beast-party";
import { beastGearByKey } from "./chenxi-gear";
import type { Save } from "./saves";

export type StoredBeast = {
  id: string;
  species: string;
  level: number;
  xp: number;
};
export type PartyBeast = StoredBeast & { species: BeastId };

export const beastIdSchema = z.string().default("");
const count = z.number().int().min(0);
export const partyBeastSchema = z.object({
  id: beastIdSchema,
  species: z.string(),
  level: count.min(1).max(30),
  xp: count,
});

export function isPartyBeast(beast: StoredBeast): beast is PartyBeast {
  return isPlayerBeast(beast.species);
}

export const beastNumber = (id: string) => {
  const number = Number(id.slice(1));
  return /^b\d+$/.test(id) && number > 0 && Number.isSafeInteger(number)
    ? number
    : 0;
};

export function normalizeBeasts(chenxi: Save["chenxi"]): Save["chenxi"] {
  const { economy } = chenxi;
  const candidates = chenxi.party.length
    ? chenxi.party
    : chenxi.beast
      ? [chenxi.beast]
      : [];
  const valid = candidates.filter(isPartyBeast);
  const members = valid.slice(0, partyTuning.maxParty);
  const house = [...economy.beastHouse, ...valid.slice(partyTuning.maxParty)];
  const lots = Object.entries(economy.lots).sort(
    ([a], [b]) => Number(a) - Number(b),
  );
  let seq = [...members, ...house, ...lots.map(([, lot]) => lot)].reduce(
    (max, beast) => Math.max(max, beastNumber(beast.id)),
    chenxi.beastSeq,
  );
  const used = new Set<string>();
  function identify<T extends StoredBeast>(beast: T): T {
    const id =
      beastNumber(beast.id) && !used.has(beast.id) ? beast.id : `b${++seq}`;
    used.add(id);
    return { ...beast, id };
  }
  const party = members.map(identify);
  const beastHouse = house.map(identify);
  const numberedLots = lots.map(
    ([tile, lot]) => [tile, identify(lot)] as const,
  );
  const owned = [
    ...party,
    ...beastHouse,
    ...numberedLots.flatMap(([, lot]) => (lot.owner === "player" ? [lot] : [])),
  ];
  const assigned = new Map<string, string>();
  const { beastOwned, beastEquipped } = economy.gear;
  for (const { id } of owned) {
    const key = beastEquipped[id];
    if (key && beastGearByKey(key)) assigned.set(id, key);
  }
  for (const [species, key] of Object.entries(beastEquipped)) {
    if (
      !key ||
      !beastGearByKey(key) ||
      !isBeastId(species) ||
      used.has(species)
    )
      continue;
    const beast = owned.find(
      (beast) => beast.species === species && !assigned.has(beast.id),
    );
    if (beast) assigned.set(beast.id, key);
  }
  const counts = new Map<string, number>();
  const equipped: Record<string, string> = {};
  for (const { id } of owned) {
    const key = assigned.get(id);
    if (!key) continue;
    const count = counts.get(key) ?? 0;
    if (count >= (beastOwned[key] ?? 0)) continue;
    equipped[id] = key;
    counts.set(key, count + 1);
  }
  return {
    ...chenxi,
    beast: party[0] ?? null,
    party,
    beastSeq: seq,
    economy: {
      ...economy,
      beastHouse,
      lots: Object.fromEntries(numberedLots),
      gear: { ...economy.gear, beastEquipped: equipped },
    },
  };
}
