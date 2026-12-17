import { cityMinigameRules } from "../../data/chenxi-city-minigames";
import { integer, roll, type RunClock } from "./core";

const rules = cityMinigameRules.stock;

export function stock(clock: RunClock) {
  const state = {
    ...clock,
    id: "stock" as const,
    prices: [rules.startPrice] as number[],
    price: rules.startPrice as number,
    drift: 0,
    changeAt: 0,
    bought: null as number | null,
    profit: 0,
    lastTrade: null as number | null,
    tradeAt: 0,
  };
  changeDrift(state);
  return state;
}
export type Stock = ReturnType<typeof stock>;

function changeDrift(state: Stock) {
  state.drift = roll(state) < 0.5 ? -rules.drift : rules.drift;
  state.changeAt = state.elapsed + integer(state, ...rules.driftMs);
}

export function stockTick(state: Stock) {
  if (state.elapsed % rules.updateMs !== 0) return;
  if (state.elapsed >= state.changeAt) changeDrift(state);
  const price = state.price + state.drift + (2 * roll(state) - 1) * rules.noise;
  state.price =
    price < rules.minPrice
      ? 2 * rules.minPrice - price
      : price > rules.maxPrice
        ? 2 * rules.maxPrice - price
        : price;
  state.prices.push(state.price);
  if (state.prices.length > rules.historyLength) state.prices.shift();
}

export function trade(state: Stock, side: "buy" | "sell") {
  if (side === "buy" && state.bought === null) state.bought = state.price;
  if (side === "sell" && state.bought !== null) {
    const profit = state.price - state.bought;
    state.lastTrade = profit;
    state.tradeAt = state.elapsed;
    state.profit += profit;
    state.score = Math.max(0, Math.round(state.profit));
    state.bought = null;
  }
}
