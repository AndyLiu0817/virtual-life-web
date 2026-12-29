import { expect, test } from "vitest";
import { chenxiEvent } from "../src/data/chenxi-economy";
import { stockIds, stockNews } from "../src/data/chenxi-stocks";
import {
  carryOver,
  chenxiRating,
  stockValue,
  totalAssets,
} from "../src/game/campaign";
import {
  enterChenxi,
  invest,
  onDistrictUpgraded,
  payToll,
  sellStockForToll,
  settleRivalToll,
} from "../src/game/chenxi";
import { stationValue } from "../src/game/chenxi-stations";
import { creditRival, shadowTurn } from "../src/game/chenxi-shadow";
import { stockDefaults, stocksSchema } from "../src/game/chenxi-stock-schema";
import {
  buyStock,
  drawStockNews,
  feeRate,
  maxBuy,
  sellStock,
  stockOfTile,
  stockRoundEnd,
  stockTradeValue,
  tollDividend,
  type StockEntry,
} from "../src/game/chenxi-stocks";
import {
  createSave,
  exportSave,
  importSave,
  SAVE_VERSION,
  type Save,
} from "../src/game/saves";

const id = "chenguang";
const city = enterChenxi(
  createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
);

function awake(cash = 100_000): Save {
  const save = structuredClone(city);
  save.cash = cash;
  save.turn = 15;
  save.chenxi.story.awakened = true;
  return save;
}

const market = (save: Save) => save.chenxi.stocks.market;
const quote = (save: Save) => market(save)[id];

function seed(
  save: Save,
  entry: Partial<StockEntry>,
  stock: (typeof stockIds)[number] = id,
) {
  Object.assign(market(save)[stock], entry);
}

function landed(save: Save, tile: number, cash = 100_000) {
  Object.assign(save.chenxi.shadow, {
    active: true,
    tile: tile - 1,
    previousTile: tile - 2,
    cash,
  });
  return shadowTurn(save, [1], () => 0.99)!;
}

test("五區預設與存檔、快照和舊匯出往返", () => {
  expect(SAVE_VERSION).toBe(1);
  expect(city.chenxi.stocks).toEqual(stockDefaults());
  expect(city.chenxiStart!.chenxi.stocks).toEqual(stockDefaults());
  expect(Object.keys(market(city))).toEqual(stockIds);
  for (const stock of Object.values(market(city)))
    expect(stock).toEqual({
      price: 100,
      previousClose: 100,
      history: [100],
      player: 0,
      shadow: 0,
      net: 0,
    });
  const legacy = JSON.parse(exportSave(city));
  delete legacy.chenxi.stocks;
  delete legacy.chenxiStart.chenxi.stocks;
  expect(importSave(JSON.stringify(legacy))).toEqual(city);
  const save = buyStock(awake(), id, 10);
  seed(save, { shadow: 23, history: [100, 90], price: 90 });
  expect(importSave(exportSave(save))).toEqual(save);
  expect(
    stocksSchema.safeParse({
      market: { chenguang: { player: 502, shadow: 499 } },
    }).success,
  ).toBe(false);
  expect(
    stocksSchema.parse({ market: { chenguang: { player: 123 } } }).market
      .shuxiang,
  ).toEqual(quote(city));
});

test.each([
  ["社會新鮮人", 0.01, 1010],
  ["會計", 0.005, 1005],
  ["程式設計師", 0, 1000],
  ["會計師", 0.01, 1010],
] as const)("%s 按職業費率交易", (job, rate, cost) => {
  const save = awake(2000);
  save.chenxi.job = job;
  expect(feeRate(job)).toBe(rate);
  expect(buyStock(save, id, 10).cash).toBe(2000 - cost);
});

test("手續費在半元進位，現金恰好夠可買", () => {
  const save = awake(704);
  save.chenxi.job = "會計";
  seed(save, { price: 70 });
  expect(stockTradeValue(70, 10, "會計", "buy")).toBe(704);
  expect(stockTradeValue(70, 10, "會計", "sell")).toBe(696);
  expect(maxBuy(save, id)).toBe(10);
  expect(buyStock(save, id, 10).cash).toBe(0);
  expect(maxBuy({ ...save, cash: 703 }, id)).toBe(0);
});

test("交易驗證、股池、全賣零股及當回合淨量", () => {
  const save = awake(5000);
  expect(buyStock({ ...city, cash: 100_000 }, id, 10).chenxi.stocks).toBe(
    city.chenxi.stocks,
  );
  for (const size of [-10, 0, 1, 1.5, 11, 50, Infinity])
    expect(buyStock(save, id, size)).toBe(save);
  expect(sellStock(save, id, 10)).toBe(save);
  expect(maxBuy(save, id)).toBe(40);
  seed(save, { player: 19, shadow: 961 });
  expect(maxBuy(save, id)).toBe(20);
  expect(buyStock(save, id, 30)).toBe(save);
  expect(sellStock(save, id, 9)).toBe(save);
  const bought = buyStock(save, id, 20);
  expect(quote(bought)).toMatchObject({
    player: 39,
    shadow: 961,
    net: 20,
    price: 100,
  });
  const sold = sellStock(bought, id, 20);
  expect(quote(sold)).toEqual(quote(save));
  expect(sold.cash).toBe(4960);
  const cleared = sellStock(sold, id, 19);
  expect(quote(cleared)).toMatchObject({ player: 0, net: -19 });
  expect(cleared.cash).toBe(6841);
});

test("未覺醒略過，開盤只登記一次且影不交易", () => {
  const random = () => {
    throw new Error("這一回合不用抽股價");
  };
  expect(stockRoundEnd(city, random)).toBe(city);
  const save = awake();
  Object.assign(save.chenxi.shadow, { active: true, cash: 10000 });
  const opened = stockRoundEnd(save, random);
  expect(opened.chenxi.stocks).toEqual({
    ...stockDefaults(),
    lastTickTurn: 15,
  });
  expect(opened.chenxi.shadow.cash).toBe(10000);
  expect(stockRoundEnd(opened, random)).toBe(opened);
  expect(stockRoundEnd({ ...opened, turn: 14 }, random).chenxi.stocks).toBe(
    opened.chenxi.stocks,
  );
});

test.each([
  [0, 0, 100, 90],
  [1, 0, 100, 110],
  [0.5, 100, 100, 103],
  [0.5, -100, 100, 97],
  [1, 1000, 100, 125],
  [0, -1000, 100, 75],
  [0, -1000, 11, 10],
  [0.53, 10, 100, 101],
  [1, 1000, 10000, 12500],
])("結算亂數 %s、淨量 %s、原價 %s 得 %s", (roll, net, price, close) => {
  const save = awake();
  save.chenxi.stocks.lastTickTurn = 14;
  seed(save, {
    price,
    net,
    history: Array.from({ length: 60 }, (_, index) => 100 + index),
  });
  const next = stockRoundEnd(save, () => roll);
  expect(quote(next)).toMatchObject({
    price: close,
    previousClose: price,
    net: 0,
  });
  expect(quote(next).history).toHaveLength(60);
  expect(quote(next).history[0]).toBe(101);
  expect(quote(next).history.at(-1)).toBe(close);
  expect(next.chenxi.stocks.lastTickTurn).toBe(15);
});

test("只有覺醒後玩家與影加蓋會漲價", () => {
  const save = awake();
  const first = invest(save, 1);
  const second = invest(first, 1);
  const third = invest(second, 1);
  expect(quote(first).price).toBe(100);
  expect(quote(second)).toMatchObject({
    price: 105,
    previousClose: 100,
    history: [100],
  });
  expect(quote(third).price).toBe(110);
  expect(stockIds.slice(1).map((stock) => market(third)[stock].price)).toEqual([
    100, 100, 100, 100,
  ]);
  expect(onDistrictUpgraded(city, 1)).toBe(city);
  expect(onDistrictUpgraded(save, 20)).toBe(save);
  expect(stockOfTile(41)).toBe("tianxing");
  const shadow = landed(awake(), 4).save;
  expect(quote(shadow).price).toBe(100);
  const upgraded = landed(shadow, 4).save;
  expect(upgraded.chenxi.districts[4].level).toBe(2);
  expect(quote(upgraded).price).toBe(105);
});

test("大股東門檻、區域與地主資格", () => {
  const save = awake();
  seed(save, { player: 500, shadow: 500 });
  expect(tollDividend(save, 1, 2000, "shadow")).toEqual({
    holder: null,
    dividend: 0,
  });
  seed(save, { player: 501, shadow: 499 });
  expect(tollDividend(save, 7, 105, "shadow")).toEqual({
    holder: "player",
    dividend: 11,
  });
  for (const tile of [14, 20])
    expect(tollDividend(save, tile, 2000, "shadow").dividend).toBe(0);
  expect(tollDividend(save, 1, 2000, "player").dividend).toBe(0);
});

test("玩家在賣股前判定分紅，影實收扣除分紅", () => {
  const save = awake(0);
  save.chenxi.districts[1] = { owner: "shadow", invested: 20000, level: 1 };
  seed(save, { player: 510 });
  const payment = settleRivalToll(save, 1);
  expect(payment).toMatchObject({
    amount: 4000,
    ownerIncome: 3600,
    dividend: 400,
    stockSales: [{ id, shares: 50, proceeds: 4950 }],
  });
  expect(quote(payment.save).player).toBe(460);
  expect(payment.save.cash).toBe(1350);
  const credited = creditRival(payment.save, "shadow", payment.ownerIncome);
  expect(credited.chenxi.shadow.cash - save.chenxi.shadow.cash).toBe(3600);
  seed(save, { player: 490, shadow: 510 });
  expect(settleRivalToll(save, 1)).toMatchObject({
    amount: 4000,
    ownerIncome: 4000,
    dividend: 0,
  });
});

test("影付費只以實際付款計分紅，駐守加成計入過路費", () => {
  const save = awake(0);
  save.chenxi.districts[4] = { owner: "player", level: 1, invested: 20000 };
  seed(save, { shadow: 510 });
  const partial = landed(save, 4, 1005);
  expect(partial.save.cash).toBe(904);
  expect(partial.save.chenxi.shadow.cash).toBe(101);
  expect(partial.notice).toBe(
    "影付給你過路費 NT$1,005（大股東影分走 NT$101）。",
  );
  seed(save, { player: 510, shadow: 490 });
  const full = landed(save, 4, 12000);
  expect(full.save.cash).toBe(12000);
  expect(full.save.chenxi.shadow.cash).toBe(0);
  expect(full.notice).toBe("影付給你過路費 NT$12,000。");
  seed(save, { player: 0, shadow: 510 });
  save.chenxi.economy.lots[4] = {
    id: "b21",
    owner: "player",
    species: "shuoxin",
    level: 5,
    invested: 1000,
    xp: 0,
  };
  const received = landed(save, 4, 13500);
  expect(received.save.cash).toBe(12150);
  expect(received.save.chenxi.shadow.cash).toBe(1350);
  expect(received.notice).toContain(
    "過路費 NT$13,500（含駐守靈獸 NT$1,500）（大股東影分走 NT$1,350）",
  );
  save.cash = 13500;
  save.chenxi.districts[4].owner = "shadow";
  save.chenxi.economy.lots[4].owner = "shadow";
  seed(save, { player: 510, shadow: 0 });
  const paid = settleRivalToll(save, 4);
  expect(paid).toMatchObject({
    amount: 4500,
    dividend: 450,
    ownerIncome: 4050,
  });
  expect(paid.save.cash).toBe(9450);
});

test("抵過路費依市值及代碼順序，只賣必要股數，股票優先於街區及負債", () => {
  const save = awake(500);
  save.chenxi.districts[1] = { owner: "player", level: 1, invested: 1000 };
  seed(save, { price: 50, player: 40 });
  seed(save, { price: 100, player: 20 }, "shuxiang");
  seed(save, { price: 105, player: 9 }, "laogang");
  expect(sellStockForToll(save, 500)).toBe(save);
  expect(market(payToll(save, 500))).toEqual(market(save));
  const single = sellStockForToll(save, 991);
  expect(quote(single)).toMatchObject({ player: 30, net: -10 });
  expect(single.cash).toBe(995);
  const multiple = payToll(save, 2900);
  expect(quote(multiple).player).toBe(0);
  expect(market(multiple).shuxiang).toMatchObject({ player: 10, net: -10 });
  expect(multiple.cash).toBe(570);
  expect(multiple.chenxi.districts).toEqual(save.chenxi.districts);
  const all = payToll(save, 7000);
  expect(Object.values(market(all)).every((stock) => stock.player === 0)).toBe(
    true,
  );
  expect(all.chenxi.districts).toEqual({});
  expect(all.chenxi.debt).toBe(604);
  save.chenxi.job = "程式設計師";
  expect(sellStockForToll(save, 1000).cash).toBe(1000);
});

test("影先賣再以 30% 預算買，便宜優先、同價依股票順序並受股池限制", () => {
  const save = awake();
  save.chenxi.stocks.lastTickTurn = 14;
  Object.assign(save.chenxi.shadow, { cash: 10000, active: true });
  seed(save, { price: 90, player: 980 });
  seed(save, { price: 90 }, "shuxiang");
  seed(save, { price: 80, player: 990 }, "laogang");
  seed(save, { price: 120, shadow: 20 }, "xingguang");
  seed(save, { price: 119, shadow: 20 }, "tianxing");
  const next = stockRoundEnd(save, () => 0.5);
  expect(quote(next)).toMatchObject({ shadow: 20, price: 91, net: 0 });
  expect(market(next).shuxiang).toMatchObject({ shadow: 10, price: 90 });
  expect(market(next).laogang).toMatchObject({ shadow: 10 });
  expect(market(next).xingguang).toMatchObject({ shadow: 0, price: 119 });
  expect(market(next).tianxing).toMatchObject({ shadow: 20, price: 119 });
  expect(next.chenxi.shadow.cash).toBe(8841);
  expect(importSave(exportSave(next))).toEqual(next);
  save.chenxi.shadow.active = false;
  expect(stockRoundEnd(save, () => 0.5).chenxi.shadow.cash).toBe(10000);
  expect(market(stockRoundEnd(save, () => 0.5)).xingguang.shadow).toBe(20);
});

test.each([
  [0, 0, stockNews.good[0], 120],
  [0, 0.9, stockNews.good[1], 120],
  [0.9, 0, stockNews.bad[0], 80],
  [0.9, 0.9, stockNews.bad[1], 80],
])(
  "股市新聞能抽四則文案（方向 %s、文案 %s）",
  (direction, template, text, price) => {
    const save = awake();
    const draws = [0, 0, direction, template];
    const news = drawStockNews(save, () => draws.shift()!)!;
    expect(news.text).toBe(text.replace("{區}", "晨光西町"));
    expect(news.save.experience).toBe(save.experience + chenxiEvent.experience);
    expect(quote(news.save)).toMatchObject({
      price,
      previousClose: 100,
      history: [100],
      net: 0,
    });
  },
);

test("新聞覺醒門檻、25% 機率和跌價下限", () => {
  expect(
    drawStockNews(city, () => {
      throw new Error("未覺醒不抽");
    }),
  ).toBeNull();
  const save = awake();
  expect(drawStockNews(save, () => 0.25)).toBeNull();
  seed(save, { price: 11 }, "tianxing");
  const draws = [0.249, 0.99, 0.99, 0];
  expect(drawStockNews(save, () => draws.shift()!)!).toMatchObject({
    name: "天星商圈",
    before: 11,
    after: 10,
    good: false,
  });
});

test("總資產、評價與二代只帶入玩家持股市值", () => {
  const save = awake(123);
  const lot = {
    id: "b22",
    owner: "player",
    species: "shuoxin",
    level: 2,
    xp: 0,
    invested: 2000,
  };
  save.chenxi.economy.lots[4] = lot;
  save.chenxi.districts[1] = { owner: "player", level: 1, invested: 1000 };
  const previous = carryOver(save);
  seed(save, { player: 10, shadow: 500, price: 123 });
  expect(stockValue(save)).toBe(1230);
  const assets = 123 + 1000 + stationValue(lot) + lot.invested + 1230;
  expect(totalAssets(save)).toBe(assets);
  expect(chenxiRating(save).assets).toBe(assets);
  expect(carryOver(save)).toEqual({ ...previous, cash: assets });
});
