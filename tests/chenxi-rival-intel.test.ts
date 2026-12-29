import { expect, test } from "vitest";
import {
  chenxiMetro,
  chenxiRival,
  rivalPersonalities,
} from "../src/data/chenxi-rival";
import { chenxiStocks } from "../src/data/chenxi-stocks";
import { enterChenxi } from "../src/game/chenxi";
import {
  metroDestinations,
  metroRideBlock,
  rideMetro,
} from "../src/game/chenxi-metro";
import {
  canSeeShadowHand,
  revealShadowHand,
  rivalPersonality,
  shadowDossier,
  shadowIntent,
} from "../src/game/chenxi-rival";
import { planShadowCard } from "../src/game/chenxi-shadow";
import {
  publishStockNews,
  registerStockNews,
  stockNewsDue,
  stockRoundEnd,
} from "../src/game/chenxi-stocks";
import { withShadow } from "../src/game/chenxi-shadow";
import {
  createSave,
  exportSave,
  importSave,
  type Save,
} from "../src/game/saves";

const city = enterChenxi(
  createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
);

function rival(
  patch: Partial<Save["chenxi"]["shadow"]> = {},
  save: Save = city,
) {
  const cloned = structuredClone(save);
  return withShadow(
    {
      ...cloned,
      chenxi: {
        ...cloned.chenxi,
        story: {
          ...cloned.chenxi.story,
          awakened: true,
          shadowIntroSeen: true,
        },
      },
    },
    { active: true, mapHand: ["audit", "shield"], ...patch },
  );
}

test("舊存檔補上影的個性與快訊欄位", () => {
  const raw = JSON.parse(exportSave(city));
  delete raw.chenxi.shadow.personality;
  delete raw.chenxi.shadow.handRevealUntil;
  delete raw.chenxi.stocks.lastNewsTurn;
  const loaded = importSave(JSON.stringify(raw));
  expect(loaded.chenxi.shadow.personality).toBe(chenxiRival.personality);
  expect(loaded.chenxi.shadow.handRevealUntil).toBeNull();
  expect(loaded.chenxi.stocks.lastNewsTurn).toBeNull();
  expect(rivalPersonality(loaded).name).toBe("搶地型");
});

test("三種個性會改寫買地、炒股與陷害門檻", () => {
  expect(rivalPersonalities.land.reserve).toBe(5000);
  expect(rivalPersonalities.stock.stockBudgetRate).toBeGreaterThan(
    rivalPersonalities.land.stockBudgetRate,
  );
  expect(rivalPersonalities.trap.trapChanceBehind).toBeGreaterThan(
    rivalPersonalities.land.trapChanceBehind,
  );
  const land = rival({ personality: "land", cash: 40000, mapHand: ["audit"] });
  const trap = rival({ personality: "trap", cash: 40000, mapHand: ["audit"] });
  land.chenxi.districts = {
    1: { owner: "player", level: 1, invested: 20000 },
  };
  trap.chenxi.districts = land.chenxi.districts;
  land.cash = 80000;
  trap.cash = 80000;
  expect(planShadowCard(land, () => 0.7)).toBeNull();
  expect(planShadowCard(trap, () => 0.7)?.id).toBe("audit");
});

test("影的意圖依個性指出本回合目標", () => {
  const land = rival({ personality: "land" });
  expect(shadowIntent(land)).toBe("影正盯著商業區");
  const stock = rival({ personality: "stock" });
  stock.chenxi.stocks.market.shuxiang.price = 40;
  expect(shadowIntent(stock)).toBe("影正盯著書香街的股價");
  const trap = rival({ personality: "trap" });
  trap.chenxi.districts = {
    38: { owner: "player", level: 1, invested: 60000 },
  };
  expect(shadowIntent(trap)).toBe("影正盯著你的天星商圈");
});

test("影的檔案列出公開資訊，手牌預設隱藏", () => {
  const save = rival({
    cash: 12345,
    job: "保全",
    jobLevel: 2,
    mapHand: ["audit"],
  });
  save.chenxi.districts = {
    11: { owner: "shadow", level: 2, invested: 48000 },
  };
  save.chenxi.stocks.market.chenguang.shadow = 20;
  const hidden = shadowDossier(save);
  expect(hidden).toMatchObject({
    cash: 12345,
    job: "保全",
    jobLevel: 2,
    handHidden: true,
    hand: [],
    handCount: 1,
  });
  expect(hidden.properties[0]).toMatchObject({ name: "書香街一", level: 2 });
  expect(hidden.holdings[0]).toMatchObject({ name: "晨光西町", shares: 20 });
  expect(canSeeShadowHand(save)).toBe(false);

  const detective = { ...save, chenxi: { ...save.chenxi, job: "徵信偵探" } };
  expect(shadowDossier(detective).hand).toEqual(["查稅"]);
  const revealed = revealShadowHand(save);
  expect(canSeeShadowHand(revealed)).toBe(true);
  expect(shadowDossier(revealed).handHidden).toBe(false);
});

test("捷運付費任選站或街區，並保留限制", () => {
  const west = { ...structuredClone(city), boardTile: 9, cash: 10000 };
  expect(metroDestinations(west).map(({ tile }) => tile)).toEqual(
    expect.arrayContaining([37, 1, 38]),
  );
  expect(metroDestinations(west).some(({ tile }) => tile === 9)).toBe(false);
  const closed = {
    ...west,
    chenxi: {
      ...west.chenxi,
      mapCards: { ...west.chenxi.mapCards, closed: { 1: west.turn } },
    },
  };
  expect(metroDestinations(closed).some(({ tile }) => tile === 1)).toBe(false);
  expect(metroRideBlock({ ...west, cash: chenxiMetro.fare - 1 }, 37)).toMatch(
    /車資不足/,
  );
  const arrived = rideMetro(west, 38);
  expect(arrived).toMatchObject({
    boardTile: 38,
    cash: west.cash - chenxiMetro.fare,
    previousTile: null,
  });
  expect(arrived.chenxi.districts[38]).toBeUndefined();
  expect(rideMetro(west, 9)).toBe(west);
});

test("覺醒後每四回合發布股市快訊並改價", () => {
  const save = rival();
  save.turn = 15;
  save.chenxi.stocks.lastTickTurn = 15;
  const registered = registerStockNews(save);
  expect(registered.chenxi.stocks.lastNewsTurn).toBe(15);
  expect(stockNewsDue(registered)).toBe(false);
  const later = { ...registered, turn: 15 + chenxiStocks.newsInterval };
  expect(stockNewsDue(later)).toBe(true);
  const news = publishStockNews(later, () => 0)!;
  expect(news.text).toContain("晨光西町");
  expect(news.after).not.toBe(news.before);
  expect(news.save.chenxi.stocks.market.chenguang.price).toBe(news.after);
  expect(news.save.experience).toBe(later.experience);
  expect(news.save.chenxi.stocks.lastNewsTurn).toBe(later.turn);
  expect(publishStockNews(news.save, () => 0)).toBeNull();
});

test("搶地型影的股票預算維持既有門檻", () => {
  const save = rival({ personality: "land", cash: 10000 });
  save.turn = 16;
  save.chenxi.stocks.lastTickTurn = 15;
  save.chenxi.stocks.market.xingguang.price = 90;
  const next = stockRoundEnd(save, () => 0.5);
  expect(next.chenxi.shadow.cash).toBeLessThan(10000);
  expect(next.chenxi.stocks.market.xingguang.shadow).toBeGreaterThan(0);
});
