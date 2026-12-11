import type { BeastId } from "../src/data/beasts";
import { withParty as updateParty } from "../src/game/beast-party";
import type { PartyBeast } from "../src/game/beast-party-schema";
import type { Save } from "../src/game/saves";

export const testBeast = (
  species: BeastId = "shuoxin",
  level = 1,
  xp = 0,
  id = "b1",
): PartyBeast => ({ id, species, level, xp });

export function withParty(save: Save, party: readonly PartyBeast[]) {
  const seeded = updateParty(save, party);
  seeded.chenxi.beastSeq = Math.max(
    seeded.chenxi.beastSeq,
    ...party.map(({ id }) => Number(id.slice(1))),
  );
  return seeded;
}

export const withLead = (save: Save, beast: PartyBeast | null) =>
  withParty(save, beast ? [beast] : []);

export const beastProfile = {
  name: "小晴",
  gender: "girl",
  birthday: { month: 5, day: 13 },
  bloodType: "A",
} as const;
