import { bossTuning } from "../data/boss-tuning";
import type { BeastId } from "../data/beasts";
import { careerTuning } from "../data/career-tuning";
import { partyTuning } from "../data/beast-party";
import { battleTuning } from "../data/battle-tuning";
import { grantBeast } from "./beast-party";
import type { PartyBeast } from "./beast-party-schema";
import { holdsJob } from "./chenxi-perks";
import type { Save } from "./saves";

export const isWildCapturable = (species: string) =>
  (partyTuning.wildSpecies as readonly string[]).includes(species);

export const captureRate = (save: Save) =>
  Math.round(
    (partyTuning.captureRate +
      (holdsJob(save, partyTuning.researcherJob)
        ? partyTuning.researcherBonus
        : 0) +
      (save.chenxi.job === "馭獸師" ? careerTuning.beastMasterCapture : 0)) *
      100,
  ) / 100;

export const encounterCaptureRate = (save: Save, species: BeastId) =>
  species === "xishu" ? bossTuning.legendary.captureRate : captureRate(save);

export function rollCapture(
  save: Save,
  species: BeastId,
  level: number,
  random = Math.random,
): {
  captured: boolean;
  rate: number;
  save: Save;
  beast?: PartyBeast;
  destination?: "party" | "house";
} {
  const rate = encounterCaptureRate(save, species);
  if ((species === "xishu" || isWildCapturable(species)) && random() < rate)
    return {
      captured: true,
      rate,
      ...grantBeast(
        save,
        species,
        Math.min(battleTuning.maxBeastLevel, Math.max(1, level)),
      ),
    };
  return { captured: false, rate, save };
}
