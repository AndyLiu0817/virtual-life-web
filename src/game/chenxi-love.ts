import { chenxiLove, familyEvents } from "../data/chenxi-story";
import { familySupport } from "../data/chenxi-story-script";
import { currentPartner } from "../data/love-partners";
import { changeValue } from "./deities";
import type { Save } from "./saves";

export function canPropose(save: Save) {
  return (
    save.stage === "chenxi" &&
    save.dating &&
    !save.spouse &&
    save.affection === chenxiLove.proposeAffection &&
    !!currentPartner(save.partner)
  );
}

export function marry(save: Save): Save {
  if (!canPropose(save) || save.cash < chenxiLove.weddingFee) return save;
  const partner = save.partner!;
  return {
    ...save,
    cash: save.cash - chenxiLove.weddingFee,
    spouse: partner,
    marriage: { turn: save.turn, partner },
  };
}

export function shouldAskFamily(save: Save) {
  return (
    save.stage === "chenxi" &&
    save.chenxi.clues >= 1 &&
    save.chenxi.story.familyChoice === null &&
    !!(save.spouse || save.dating)
  );
}

export function chooseFamily(save: Save, choice: "told" | "silent"): Save {
  if (!shouldAskFamily(save)) return save;
  return {
    ...save,
    chenxi: {
      ...save.chenxi,
      story: { ...save.chenxi.story, familyChoice: choice },
    },
  };
}

export function drawFamilySupport(save: Save, random = Math.random) {
  return save.spouse && save.chenxi.story.familyChoice === "told"
    ? familySupport[Math.floor(random() * familySupport.length)]
    : undefined;
}

export function settleFamilyEvent(save: Save, random = Math.random) {
  const event = familyEvents[Math.floor(random() * familyEvents.length)];
  return {
    event,
    ...changeValue(save, event.reward, chenxiLove.family[event.reward]),
  };
}

export function spouseSalary(save: Save) {
  return save.stage === "chenxi"
    ? (currentPartner(save.spouse)?.salary ?? 0)
    : 0;
}
