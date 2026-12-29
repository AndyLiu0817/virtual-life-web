import { chenxiMoney } from "../data/chenxi-story";
import {
  metroDestinations,
  metroFare,
  metroRideBlock,
  stationName,
} from "../game/chenxi-metro";
import type { Save } from "../game/saves";
import { cityChoice } from "./dialog";
import "./shadow-intel.css";

export async function chooseMetroDestination(
  app: HTMLElement,
  save: Save,
): Promise<number | null> {
  const stops = metroDestinations(save);
  const fare = chenxiMoney(metroFare);
  const blocked = save.cash < metroFare;
  const choice = await cityChoice(
    app,
    stationName(save.boardTile) ?? "捷運",
    blocked
      ? `車資 ${fare}，現金不足，只能留在本站。抵達後不會觸發該格事件。`
      : `支付車資 ${fare}，可前往其他捷運站或街區。抵達後不會觸發該格事件，停業中的街區不能選。`,
    [
      { label: "留在本站" },
      ...stops.map(({ label, tile }) => ({
        label: `${label}・${fare}`,
        disabled: !!metroRideBlock(save, tile),
      })),
    ],
    false,
    undefined,
    "chenxi-metro-choice",
  );
  if (choice <= 0 || choice > stops.length) return null;
  return stops[choice - 1].tile;
}
