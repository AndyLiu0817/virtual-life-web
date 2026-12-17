import type { NewCityMinigameId } from "../../data/chenxi-city-minigames";
import { clock, remaining, tickMs, type Point, type Viewport } from "./core";
import { boba, ingredient } from "./boba";
import { changeLane, delivery, deliveryTick } from "./delivery";
import { docs, docsTick, sortFile } from "./docs";
import { photo, photoTick, shutter } from "./photo";
import { ringCharge, ringRelease, ringTick, ringtoss } from "./ringtoss";
import { stock, stockTick, trade } from "./stock";
import { taxi, taxiRelease, taxiRoute, taxiTick } from "./taxi";
import { windowRun, windowTick, wipe } from "./window";

const games = {
  boba,
  delivery,
  docs,
  photo,
  ringtoss,
  stock,
  taxi,
  window: windowRun,
};
export type CityRun = ReturnType<(typeof games)[NewCityMinigameId]>;

export type CityInput =
  | { kind: "lane"; direction: -1 | 1 }
  | { kind: "trade"; side: "buy" | "sell" }
  | { kind: "shutter" }
  | { kind: "ingredient"; group: number; choice: number }
  | { kind: "route"; node: number }
  | { kind: "depart"; canceled: boolean }
  | { kind: "wipe"; point: Point | null }
  | { kind: "sort"; folder: number | null; serial: number }
  | { kind: "charge"; aim: number }
  | { kind: "throw"; canceled: boolean };

export function startCityRun(
  id: NewCityMinigameId,
  seed: number,
  viewport: Viewport,
): CityRun {
  return games[id](clock(seed, viewport));
}

function tick(run: CityRun) {
  switch (run.id) {
    case "delivery":
      return deliveryTick(run);
    case "stock":
      return stockTick(run);
    case "photo":
      return photoTick(run);
    case "taxi":
      return taxiTick(run);
    case "window":
      return windowTick(run);
    case "docs":
      return docsTick(run);
    case "ringtoss":
      return ringTick(run);
  }
}

export function advanceCityRun(state: CityRun, deltaMs: number): CityRun {
  if (!remaining(state) || deltaMs <= 0) return state;
  const run = structuredClone(state);
  run.carry += deltaMs;
  while (run.carry >= tickMs && remaining(run)) {
    run.elapsed += tickMs;
    run.carry -= tickMs;
    tick(run);
  }
  if (!remaining(run)) {
    run.carry = 0;
    if (run.id === "stock") trade(run, "sell");
  }
  return run;
}

export function applyCityInput(state: CityRun, input: CityInput): CityRun {
  if (!remaining(state)) return state;
  const run = structuredClone(state);
  switch (input.kind) {
    case "lane":
      if (run.id === "delivery") changeLane(run, input.direction);
      break;
    case "trade":
      if (run.id === "stock") trade(run, input.side);
      break;
    case "shutter":
      if (run.id === "photo") shutter(run);
      break;
    case "ingredient":
      if (run.id === "boba") ingredient(run, input.group, input.choice);
      break;
    case "route":
      if (run.id === "taxi") taxiRoute(run, input.node);
      break;
    case "depart":
      if (run.id === "taxi") taxiRelease(run, input.canceled);
      break;
    case "wipe":
      if (run.id === "window") wipe(run, input.point);
      break;
    case "sort":
      if (run.id === "docs") sortFile(run, input.folder, input.serial);
      break;
    case "charge":
      if (run.id === "ringtoss") ringCharge(run, input.aim);
      break;
    case "throw":
      if (run.id === "ringtoss") ringRelease(run, input.canceled);
      break;
  }
  return run;
}
