import { z } from "zod";
import { chenxiStocks } from "../data/chenxi-stocks";

const count = z.number().int().nonnegative();
const price = z.number().int().min(chenxiStocks.priceFloor);
const entry = z
  .object({
    price: price.default(chenxiStocks.openPrice),
    previousClose: price.default(chenxiStocks.openPrice),
    history: z
      .array(price)
      .max(chenxiStocks.historyLimit)
      .default([chenxiStocks.openPrice]),
    player: count.default(0),
    shadow: count.default(0),
    net: z.number().int().default(0),
  })
  .refine(({ player, shadow }) => player + shadow <= chenxiStocks.totalShares);

export const stocksSchema = z.object({
  lastTickTurn: count.nullable().default(null),
  lastNewsTurn: count.nullable().default(null),
  market: z
    .object({
      chenguang: entry.prefault({}),
      shuxiang: entry.prefault({}),
      laogang: entry.prefault({}),
      xingguang: entry.prefault({}),
      tianxing: entry.prefault({}),
    })
    .prefault({}),
});

export const stockDefaults = () => stocksSchema.parse({});
