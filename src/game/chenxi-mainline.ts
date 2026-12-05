import { chenxiMainline } from "../data/chenxi-mainline";
import type { Save } from "./saves";

export function shouldIntroduceShadow({ turn, chenxi }: Save) {
  return (
    !chenxi.story.shadowIntroSeen && turn >= chenxiMainline.shadowIntroTurn
  );
}

export function shouldAwaken({ turn, chenxi }: Save) {
  return !chenxi.story.awakened && turn >= chenxiMainline.awakenTurn;
}

export function shouldInvite({ chenxi }: Save, minimumClues = 2) {
  return (
    chenxi.story.awakened &&
    chenxi.clues >= minimumClues &&
    chenxi.story.gangChoice === null
  );
}

export function needsOpeningBeast({ chenxi }: Save) {
  return (
    !chenxi.beast &&
    (chenxiMainline.beastChoice === "opening" || chenxi.story.awakened)
  );
}

export function shadowRevealBranch({ chenxi }: Save) {
  return chenxi.story.gangChoice === "join" ? "accepted" : "refused";
}

export function mainlineFlags({ chenxi }: Save) {
  const { policeChoice, gangChoice, familyChoice } = chenxi.story;
  return {
    policeChoice,
    gangChoice,
    familyChoice,
    shadowWins: chenxi.shadow.wins,
  };
}
