import { beastStats, isBeastId, type BeastId } from "../data/beasts";
import { partyTuning } from "../data/beast-party";
import {
  beastNumber,
  isPartyBeast,
  type PartyBeast,
  type StoredBeast,
} from "./beast-party-schema";
import type { Save } from "./saves";

type Chenxi = Save["chenxi"];
type Economy = Chenxi["economy"];
type OwnedBeast = {
  beast: StoredBeast;
  where: "party" | "house" | "lot";
  tile?: number;
};

export const getParty = (chenxi: Chenxi): PartyBeast[] =>
  chenxi.party.length ? chenxi.party : chenxi.beast ? [chenxi.beast] : [];

export function withParty(save: Save, members: readonly PartyBeast[]): Save {
  const party = members.filter(isPartyBeast).slice(0, partyTuning.maxParty);
  return {
    ...save,
    chenxi: { ...save.chenxi, party, beast: party[0] ?? null },
  };
}

export function mintBeast<T extends string>(
  save: Save,
  species: T,
  level: number,
  xp = 0,
) {
  const beastSeq = save.chenxi.beastSeq + 1;
  return {
    save: { ...save, chenxi: { ...save.chenxi, beastSeq } },
    beast: { id: `b${beastSeq}`, species, level, xp },
  };
}

export function ownedBeasts({ chenxi }: Pick<Save, "chenxi">): OwnedBeast[] {
  return [
    ...getParty(chenxi).map((beast): OwnedBeast => ({ beast, where: "party" })),
    ...chenxi.economy.beastHouse.map((beast): OwnedBeast => ({
      beast,
      where: "house",
    })),
    ...Object.entries(chenxi.economy.lots)
      .sort(([a], [b]) => Number(a) - Number(b))
      .flatMap(([tile, beast]): OwnedBeast[] =>
        beast.owner === "player"
          ? [{ beast, where: "lot", tile: Number(tile) }]
          : [],
      ),
  ];
}

export const findBeast = (save: Save, id: string) =>
  ownedBeasts(save).find(({ beast }) => beast.id === id);

function withEconomy(save: Save, economy: Economy): Save {
  return { ...save, chenxi: { ...save.chenxi, economy } };
}

export function replaceBeast(save: Save, beast: StoredBeast): Save {
  const entry = findBeast(save, beast.id);
  const { economy } = save.chenxi;
  if (entry?.where === "party" && isPartyBeast(beast))
    return withParty(
      save,
      getParty(save.chenxi).map((member) =>
        member.id === beast.id ? beast : member,
      ),
    );
  if (entry?.where === "house")
    return withEconomy(save, {
      ...economy,
      beastHouse: economy.beastHouse.map((member) =>
        member.id === beast.id ? beast : member,
      ),
    });
  if (entry?.where === "lot" && entry.tile !== undefined)
    return withEconomy(save, {
      ...economy,
      lots: {
        ...economy.lots,
        [entry.tile]: { ...economy.lots[entry.tile], ...beast },
      },
    });
  return save;
}

export function setLead(save: Save, id: string): Save {
  const party = getParty(save.chenxi);
  const index = party.findIndex((beast) => beast.id === id);
  if (index <= 0 || save.chenxi.boss.battle) return save;
  return withParty(save, [
    party[index],
    ...party.filter((beast) => beast.id !== id),
  ]);
}

export function moveToHouse(save: Save, id: string): Save {
  const { chenxi } = save;
  const party = getParty(chenxi);
  const member = party.find((beast) => beast.id === id);
  if (!member || party.length <= 1 || chenxi.boss.battle) return save;
  return withEconomy(
    withParty(
      save,
      party.filter((beast) => beast.id !== id),
    ),
    {
      ...chenxi.economy,
      beastHouse: [...chenxi.economy.beastHouse, member],
    },
  );
}

export function joinParty(save: Save, id: string): Save {
  const { chenxi } = save;
  const party = getParty(chenxi);
  const beast = chenxi.economy.beastHouse.find((beast) => beast.id === id);
  if (
    !beast ||
    !isPartyBeast(beast) ||
    party.length >= partyTuning.maxParty ||
    (!party.length && chenxi.boss.battle)
  )
    return save;
  return withEconomy(withParty(save, [...party, beast]), {
    ...chenxi.economy,
    beastHouse: chenxi.economy.beastHouse.filter((beast) => beast.id !== id),
  });
}

export function swapIntoParty(
  save: Save,
  incomingId: string,
  outgoingId: string,
): Save {
  if (save.chenxi.boss.battle) return save;
  const moved = moveToHouse(save, outgoingId);
  if (moved === save) return save;
  const joined = joinParty(moved, incomingId);
  return joined === moved ? save : joined;
}

export function grantBeast(
  save: Save,
  species: BeastId,
  level: number,
  xp = 0,
): {
  save: Save;
  beast: PartyBeast;
  destination: "party" | "house";
} {
  const { save: numbered, beast } = mintBeast(save, species, level, xp);
  const party = getParty(numbered.chenxi);
  if (party.length && party.length < partyTuning.maxParty)
    return {
      save: withParty(numbered, [...party, beast]),
      beast,
      destination: "party",
    };
  const { economy } = numbered.chenxi;
  return {
    save: withEconomy(numbered, {
      ...economy,
      beastHouse: [...economy.beastHouse, beast],
    }),
    beast,
    destination: "house",
  };
}

export function beastLabel(save: Save, beast: StoredBeast): string {
  const name = isBeastId(beast.species)
    ? beastStats(beast.species, beast.level).name
    : "靈獸";
  const same = ownedBeasts(save)
    .filter((entry) => entry.beast.species === beast.species)
    .sort((a, b) => beastNumber(a.beast.id) - beastNumber(b.beast.id));
  const index = same.findIndex((entry) => entry.beast.id === beast.id);
  return same.length > 1 && index >= 0 ? `${name} #${index + 1}` : name;
}

export function releaseBeastGear(economy: Economy, id: string): Economy {
  const beastEquipped = { ...economy.gear.beastEquipped };
  delete beastEquipped[id];
  return { ...economy, gear: { ...economy.gear, beastEquipped } };
}
