import { districtAt } from "../data/chenxi-board";
import { chenxiEvent } from "../data/chenxi-economy";
import {
  chenxiStocks as rules,
  stockIds,
  stockNews,
  stocks,
  type StockId,
} from "../data/chenxi-stocks";
import { chenxiLots } from "../data/chenxi-lots";
import { rivalPersonality } from "./chenxi-rival";
import { stockJob } from "./chenxi-perks";
import type { Save } from "./saves";

type StockState = Save["chenxi"]["stocks"];
export type StockEntry = StockState["market"][StockId];
type Trader = "player" | "shadow";

export const stockOfTile = (tile: number) =>
  stocks.find(({ name }) => name === districtAt(tile)?.name)?.id;

export function feeRate(job: string) {
  if (job === "程式設計師") return rules.feeRateProgrammer;
  return job === "會計" ? rules.feeRateAccountant : rules.feeRate;
}

export const remainingShares = ({ player, shadow }: StockEntry) =>
  rules.totalShares - player - shadow;

export const majorityHolder = ({
  player,
  shadow,
}: StockEntry): Trader | null =>
  player > rules.majorityShares
    ? "player"
    : shadow > rules.majorityShares
      ? "shadow"
      : null;

export function stockTradeValue(
  price: number,
  shares: number,
  job: string,
  side: "buy" | "sell",
) {
  const gross = price * shares;
  const fee = Math.round(gross * feeRate(job));
  return side === "buy" ? gross + fee : gross - fee;
}

const withStocks = (save: Save, stocks: StockState): Save => ({
  ...save,
  chenxi: { ...save.chenxi, stocks },
});

function withEntry(save: Save, id: StockId, entry: StockEntry) {
  const state = save.chenxi.stocks;
  return withStocks(save, {
    ...state,
    market: { ...state.market, [id]: entry },
  });
}

function tradeStock(save: Save, id: StockId, change: number, trader: Trader) {
  if (!save.chenxi.story.awakened || !Number.isInteger(change) || !change)
    return save;
  const stock = save.chenxi.stocks.market[id];
  const buying = change > 0;
  const shares = Math.abs(change);
  const oddLot = shares % rules.tradeUnit !== 0;
  if (
    buying
      ? oddLot || shares > remainingShares(stock)
      : shares > stock[trader] || (oddLot && shares !== stock[trader])
  )
    return save;

  const account =
    trader === "player"
      ? { cash: save.cash, job: stockJob(save) }
      : save.chenxi.shadow;
  const value = stockTradeValue(
    stock.price,
    shares,
    account.job,
    buying ? "buy" : "sell",
  );
  const cash = account.cash + (buying ? -value : value);
  if (buying && cash < 0) return save;
  const updated = withEntry(save, id, {
    ...stock,
    [trader]: stock[trader] + change,
    net: stock.net + change,
  });
  return trader === "player"
    ? { ...updated, cash }
    : {
        ...updated,
        chenxi: {
          ...updated.chenxi,
          shadow: { ...updated.chenxi.shadow, cash },
        },
      };
}

export const buyStock = (save: Save, id: StockId, shares: number) =>
  shares > 0 ? tradeStock(save, id, shares, "player") : save;

export const sellStock = (save: Save, id: StockId, shares: number) =>
  shares > 0 ? tradeStock(save, id, -shares, "player") : save;

function affordableShares(stock: StockEntry, budget: number, job: string) {
  const limit = Math.min(
    remainingShares(stock),
    Math.floor(budget / stock.price),
  );
  let shares = Math.floor(limit / rules.tradeUnit) * rules.tradeUnit;
  while (
    shares > 0 &&
    stockTradeValue(stock.price, shares, job, "buy") > budget
  )
    shares -= rules.tradeUnit;
  return Math.max(0, shares);
}

export const maxBuy = (save: Save, id: StockId) =>
  save.chenxi.story.awakened
    ? affordableShares(save.chenxi.stocks.market[id], save.cash, stockJob(save))
    : 0;

export function stocksByPlayerValue(save: Save) {
  const market = save.chenxi.stocks.market;
  return [...stockIds].sort(
    (a, b) =>
      market[b].player * market[b].price - market[a].player * market[a].price,
  );
}

const adjustedPrice = (price: number, pct: number) =>
  Math.max(rules.priceFloor, Math.round(price * (1 + pct)));

export function movePrice(save: Save, id: StockId, pct: number) {
  const stock = save.chenxi.stocks.market[id];
  return withEntry(save, id, {
    ...stock,
    price: adjustedPrice(stock.price, pct),
  });
}

export function boostDistrictStock(save: Save, tile: number) {
  const id = stockOfTile(tile);
  return id && save.chenxi.story.awakened
    ? movePrice(save, id, rules.upgradeBoost)
    : save;
}

export function tollDividend(
  save: Save,
  tile: number,
  amount: number,
  ownerId: string,
) {
  const id = stockOfTile(tile);
  const holder =
    id && save.chenxi.story.awakened
      ? majorityHolder(save.chenxi.stocks.market[id])
      : null;
  const district = districtAt(tile);
  const board = district
    ? save.chenxi.economy.signboards?.[district.name]
    : undefined;
  const rate =
    holder && board?.owner === holder
      ? rules.dividendRate + chenxiLots.signboardDividendRate
      : rules.dividendRate;
  return holder && holder !== ownerId
    ? { holder, dividend: Math.round(amount * rate) }
    : { holder: null, dividend: 0 };
}

function tradeForShadow(save: Save) {
  if (!save.chenxi.shadow.active) return save;
  const style = rivalPersonality(save);
  for (const id of stockIds) {
    const { price, shadow } = save.chenxi.stocks.market[id];
    if (price >= style.stockSellAtOrAbove && shadow)
      save = tradeStock(save, id, -shadow, "shadow");
  }

  const { cash, job } = save.chenxi.shadow;
  const market = save.chenxi.stocks.market;
  let budget = Math.floor(cash * style.stockBudgetRate);
  const candidates = stockIds
    .filter((id) => market[id].price <= style.stockBuyAtOrBelow)
    .sort((a, b) => market[a].price - market[b].price);
  for (const id of candidates) {
    const shares = affordableShares(market[id], budget, job);
    if (!shares) continue;
    save = tradeStock(save, id, shares, "shadow");
    budget -= stockTradeValue(market[id].price, shares, job, "buy");
  }
  return save;
}

export function stockRoundEnd(
  save: Save,
  random = Math.random,
  shadowRested = false,
) {
  const { lastTickTurn } = save.chenxi.stocks;
  if (!save.chenxi.story.awakened) return save;
  if (lastTickTurn === null)
    return withStocks(save, { ...save.chenxi.stocks, lastTickTurn: save.turn });
  if (save.turn <= lastTickTurn) return save;

  if (!shadowRested && !save.chenxi.shadow.frozen) save = tradeForShadow(save);
  const market = { ...save.chenxi.stocks.market };
  for (const id of stockIds) {
    const { price, net, history } = market[id];
    const volume = (net / rules.volumeStepShares) * rules.volumeStepPct;
    const pct =
      (random() * 2 - 1) * rules.randomSwing +
      Math.max(-rules.volumeCap, Math.min(rules.volumeCap, volume));
    const close = adjustedPrice(price, pct);
    market[id] = {
      ...market[id],
      previousClose: price,
      price: close,
      history: [...history, close].slice(-rules.historyLimit),
      net: 0,
    };
  }
  return withStocks(save, {
    lastTickTurn: save.turn,
    lastNewsTurn: save.chenxi.stocks.lastNewsTurn,
    market,
  });
}

export function registerStockNews(save: Save) {
  if (!save.chenxi.story.awakened || save.chenxi.stocks.lastNewsTurn !== null)
    return save;
  return withStocks(save, {
    ...save.chenxi.stocks,
    lastNewsTurn: save.turn,
  });
}

export function stockNewsDue(save: Save) {
  const last = save.chenxi.stocks.lastNewsTurn;
  return (
    save.chenxi.story.awakened &&
    last !== null &&
    save.turn - last >= rules.newsInterval
  );
}

export function publishStockNews(save: Save, random = Math.random) {
  if (!stockNewsDue(save)) return null;
  const news = drawStockNews(save, random, { force: true, experience: false });
  if (!news) return null;
  return {
    ...news,
    save: withStocks(news.save, {
      ...news.save.chenxi.stocks,
      lastNewsTurn: save.turn,
    }),
  };
}

export function drawStockNews(
  save: Save,
  random = Math.random,
  options: { force?: boolean; experience?: boolean } = {},
) {
  if (!save.chenxi.story.awakened) return null;
  if (!options.force && random() >= rules.eventChance) return null;
  const drawIndex = (length: number) =>
    Math.min(length - 1, Math.floor(random() * length));
  const { id, name } = stocks[drawIndex(stocks.length)];
  const good = random() < 0.5;
  const templates = good ? stockNews.good : stockNews.bad;
  const text = templates[drawIndex(templates.length)].replace("{區}", name);
  const before = save.chenxi.stocks.market[id].price;
  const pct = good ? rules.eventSwing : -rules.eventSwing;
  const updated = movePrice(save, id, pct);
  return {
    save: {
      ...updated,
      experience:
        options.experience === false
          ? save.experience
          : save.experience + chenxiEvent.experience,
    },
    name,
    good,
    text,
    before,
    after: updated.chenxi.stocks.market[id].price,
    pct,
  };
}
