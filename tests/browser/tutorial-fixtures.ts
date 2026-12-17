import { enterChenxi } from "../../src/game/chenxi";
import type { Save } from "../../src/game/saves";

export function afterCityTutorial(save: Save): Save {
  return {
    ...save,
    tutorial: {
      ...save.tutorial,
      cityJob: true,
      cityBattle: true,
      cityLot: true,
      cityGame: true,
      cityDistrict: true,
      cityMapCard: true,
      cityStock: true,
    },
  };
}

export const experiencedCity = (save: Save) =>
  afterCityTutorial(enterChenxi(save));
