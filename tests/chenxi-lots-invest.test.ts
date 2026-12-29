import { describe, expect, it } from "vitest";
import { chenxiLots, stationInvestCost } from "../src/data/chenxi-lots";
import { growBeastsAtStart } from "../src/game/beast-growth";
import { finishChenxiTurn, toll } from "../src/game/chenxi";
import { occupyGuardianProperty } from "../src/game/chenxi-guardians";
import {
  investStationBeast,
  stationBeast,
  stationInvestOffer,
} from "../src/game/chenxi-stations";
import {
  buildSignboard,
  canBuildSignboard,
  persistStationHp,
  regenSignboardStations,
  signboardCardMultiplier,
  stationedHp,
} from "../src/game/chenxi-signboards";
import { blessPartyBeasts, deities } from "../src/game/deities";
import { tollDividend } from "../src/game/chenxi-stocks";
import { importSave, exportSave } from "../src/game/saves";
import { shadowTurn } from "../src/game/chenxi-shadow";
import { withShadow } from "../src/game/chenxi-shadow";
import { testBeast, withParty } from "./beast-fixtures";
import { bossFixture } from "./boss-fixtures";

function city() {
  const save = withParty(bossFixture(), [
    testBeast("shuoxin", 8, 0, "b1"),
    testBeast("mingzhu", 6, 0, "b2"),
  ]);
  save.cash = 200000;
  save.chenxi.beastSeq = 2;
  save.chenxi.story.awakened = true;
  return save;
}

describe("駐守投資、免費佔領、招牌店與牧靈仙", () => {
  it("投資駐守靈獸依等級加價並升級", () => {
    const save = city();
    save.chenxi.districts[1] = { owner: "player", level: 1, invested: 20000 };
    save.chenxi.economy.beastHouse = [testBeast("qinglv", 5, 0, "b3")];
    const stationed = stationBeast(save, 1, "b3");
    const offer = stationInvestOffer(stationed, 1)!;
    expect(offer.cost).toBe(stationInvestCost(5));
    expect(offer.levels).toBe(chenxiLots.investLevels);
    const invested = investStationBeast(stationed, 1);
    expect(invested.cash).toBe(stationed.cash - offer.cost);
    expect(invested.chenxi.economy.lots[1]).toMatchObject({
      level: 7,
      invested: offer.cost,
    });
    expect(toll(invested, 1)).toBeGreaterThan(toll(stationed, 1));
  });

  it("經過起點時駐守靈獸也升 1 級，靈獸之家不動", () => {
    const save = city();
    save.chenxi.districts[1] = { owner: "player", level: 1, invested: 20000 };
    save.chenxi.economy.lots[1] = {
      ...testBeast("qinglv", 9, 4, "b3"),
      owner: "player",
      invested: 0,
    };
    save.chenxi.economy.beastHouse = [testBeast("nixin", 3, 0, "b4")];
    const grown = growBeastsAtStart(save);
    expect(grown.chenxi.party.map(({ level }) => level)).toEqual([9, 7]);
    expect(grown.chenxi.economy.lots[1].level).toBe(10);
    expect(grown.chenxi.economy.beastHouse[0].level).toBe(3);
    expect(grown.stationLevelUps[0]).toMatchObject({
      fromLevel: 9,
      toLevel: 10,
    });
  });

  it("打贏守護後可免費佔領，但必須能派駐靈獸", () => {
    const save = city();
    save.chenxi.clearedGuardians = [1];
    const occupied = occupyGuardianProperty(save, 1);
    expect(occupied.cash).toBe(save.cash);
    expect(occupied.chenxi.districts[1]).toEqual({
      owner: "player",
      level: chenxiLots.occupyLevel,
      invested: 20000,
    });
    expect(occupyGuardianProperty(occupied, 1)).toBe(occupied);
  });

  it("集齊同區三塊地可蓋招牌店，並提供分紅、回血與屬性卡加成", () => {
    const save = city();
    for (const tile of [1, 4, 7])
      save.chenxi.districts[tile] = {
        owner: "player",
        level: 1,
        invested: 20000,
      };
    save.chenxi.economy.lots[1] = {
      ...testBeast("qinglv", 5, 0, "b3"),
      owner: "player",
      invested: 0,
      hp: 10,
    };
    expect(canBuildSignboard(save, 1)).toBe(true);
    const built = buildSignboard(save, 1);
    expect(built.cash).toBe(save.cash - 20000);
    expect(built.chenxi.economy.signboards["晨光西町"]).toEqual({
      owner: "player",
      invested: 20000,
    });
    expect(signboardCardMultiplier(built, "木")).toBe(
      chenxiLots.signboardCardBoost,
    );
    expect(signboardCardMultiplier(built, "火")).toBe(1);
    const healed = regenSignboardStations(built);
    expect(
      healed.chenxi.economy.lots[1].hp ??
        stationedHp(healed.chenxi.economy.lots[1]),
    ).toBe(stationedHp({ ...built.chenxi.economy.lots[1], hp: null }));
    built.chenxi.stocks.market.chenguang.player = 600;
    built.chenxi.districts[1].owner = "shadow";
    const dividend = tollDividend(built, 1, 10000, "shadow");
    expect(dividend.dividend).toBe(
      Math.round(10000 * (0.1 + chenxiLots.signboardDividendRate)),
    );
  });

  it("招牌店在失去壟斷時拆除，舊存檔可遷移", () => {
    const save = city();
    for (const tile of [1, 4, 7])
      save.chenxi.districts[tile] = {
        owner: "player",
        level: 1,
        invested: 20000,
      };
    const built = buildSignboard(save, 4);
    const lost = {
      ...built,
      chenxi: {
        ...built.chenxi,
        districts: {
          ...built.chenxi.districts,
          7: { owner: "shadow", level: 1 as const, invested: 20000 },
        },
      },
    };
    const loaded = importSave(exportSave(built));
    expect(loaded.chenxi.economy.signboards["晨光西町"].owner).toBe("player");
    const migrated = importSave(
      JSON.stringify({
        ...save,
        chenxi: {
          ...save.chenxi,
          economy: { ...save.chenxi.economy, signboards: undefined },
        },
      }),
    );
    expect(migrated.chenxi.economy.signboards).toEqual({});
    expect(canBuildSignboard(lost, 1)).toBe(false);
  });

  it("牧靈仙每回合讓隊伍靈獸升 1～2 級", () => {
    expect(deities["spirit-herder"].name).toBe("牧靈仙");
    const save = city();
    expect(blessPartyBeasts(save, () => 0).beastLevelUps[0]).toMatchObject({
      fromLevel: 8,
      toLevel: 9,
    });
    expect(blessPartyBeasts(save, () => 0.999).save.chenxi.party[0].level).toBe(
      10,
    );
  });

  it("影會投資駐守並在壟斷後蓋招牌店，駐守傷勢可寫回", () => {
    const save = withShadow(city(), {
      active: true,
      cash: 200000,
      tile: 2,
    });
    save.chenxi.shadow.active = true;
    save.turn = 20;
    for (const tile of [1, 4, 7])
      save.chenxi.districts[tile] = {
        owner: "shadow",
        level: 1,
        invested: 20000,
      };
    save.chenxi.economy.lots[4] = {
      ...testBeast("qingmang", 6, 0, "b9"),
      owner: "shadow",
      invested: 0,
    };
    const landed = shadowTurn(
      {
        ...save,
        chenxi: { ...save.chenxi, shadow: { ...save.chenxi.shadow, tile: 2 } },
      },
      [1, 1],
      () => 0.9,
    )!;
    expect(landed.save.chenxi.economy.lots[4].level).toBeGreaterThan(6);
    expect(landed.save.chenxi.economy.signboards["晨光西町"]?.owner).toBe(
      "shadow",
    );
    const hurt = persistStationHp(save, 4, 12);
    expect(hurt.chenxi.economy.lots[4].hp).toBe(12);
    const ended = finishChenxiTurn(save);
    expect(ended.turn).toBe(save.turn + 1);
  });
});
