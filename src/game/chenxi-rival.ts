import {
  chenxiRival,
  rivalPersonalities,
  type RivalPersonalityId,
} from "../data/chenxi-rival";
import {
  districtLabel,
  districtTileIds,
  districts,
} from "../data/chenxi-board";
import { jobByName } from "../data/chenxi-jobs";
import { isMapCardId, mapCards } from "../data/map-cards";
import { stockIds, stocks } from "../data/chenxi-stocks";
import { chenxiMoney } from "../data/chenxi-story";
import type { Save } from "./saves";

export function rivalPersonalityId(save: Save): RivalPersonalityId {
  return save.chenxi.shadow.personality ?? chenxiRival.personality;
}

export function rivalPersonality(save: Save) {
  return rivalPersonalities[rivalPersonalityId(save)];
}

export function canSeeShadowHand(save: Save) {
  return (
    save.chenxi.job === "徵信偵探" ||
    (save.chenxi.shadow.handRevealUntil ?? -1) >= save.turn
  );
}

/** 事件或其他系統可呼叫：暫時公開影的地圖手牌。 */
export function revealShadowHand(
  save: Save,
  turns = chenxiRival.handRevealTurns,
) {
  if (!save.chenxi.shadow.active || turns <= 0) return save;
  return {
    ...save,
    chenxi: {
      ...save.chenxi,
      shadow: {
        ...save.chenxi.shadow,
        handRevealUntil: save.turn + Math.max(0, turns - 1),
      },
    },
  };
}

function ownedCount(
  save: Save,
  district: (typeof districts)[number],
  owner: string,
) {
  return district.tiles.filter(
    (tile) => save.chenxi.districts[tile]?.owner === owner,
  ).length;
}

function targetDistrict(save: Save) {
  const personality = rivalPersonality(save);
  const ranked = [...districts].sort((a, b) => {
    const shadowA = ownedCount(save, a, "shadow");
    const shadowB = ownedCount(save, b, "shadow");
    const playerA = ownedCount(save, a, "player");
    const playerB = ownedCount(save, b, "player");
    if (personality.id === "trap")
      return playerB - playerA || b.price - a.price;
    if (personality.id === "stock") return a.price - b.price;
    return shadowA - shadowB || playerB - playerA || b.price - a.price;
  });
  return ranked[0];
}

function targetStock(save: Save) {
  const market = save.chenxi.stocks.market;
  return [...stocks].sort((a, b) => {
    const price = market[a.id].price - market[b.id].price;
    const held = market[b.id].player - market[a.id].player;
    return price || held;
  })[0];
}

export function shadowIntent(save: Save) {
  const { shadow, story } = save.chenxi;
  if (!shadow.active) return null;
  const personality = rivalPersonality(save);
  if (personality.id === "stock") {
    if (!story.awakened) return "影正盯著街區，等股市開盤";
    return `影正盯著${targetStock(save).name}的股價`;
  }
  if (personality.id === "trap") {
    const playerTiles = districtTileIds.filter(
      (tile) => save.chenxi.districts[tile]?.owner === "player",
    ).length;
    return playerTiles
      ? `影正盯著你的${targetDistrict(save).name}`
      : "影正盤算對你出手";
  }
  const district = targetDistrict(save);
  return district.name === "天星商圈"
    ? "影正盯著商業區"
    : `影正盯著${district.name}`;
}

export function shadowDossier(save: Save) {
  const { shadow, districts: owned, stocks: market } = save.chenxi;
  const properties = districtTileIds.flatMap((tile) => {
    const property = owned[tile];
    return property?.owner === "shadow"
      ? [
          {
            tile,
            name: districtLabel(tile),
            level: property.level,
            invested: property.invested,
          },
        ]
      : [];
  });
  const holdings = stockIds.flatMap((id) => {
    const shares = market.market[id].shadow;
    const stock = stocks.find((entry) => entry.id === id)!;
    return shares
      ? [{ id, name: stock.name, shares, price: market.market[id].price }]
      : [];
  });
  const reveal = canSeeShadowHand(save);
  const hand = reveal
    ? shadow.mapHand.map((id) => (isMapCardId(id) ? mapCards[id].name : id))
    : [];
  return {
    active: shadow.active,
    personality: rivalPersonality(save).name,
    intent: shadowIntent(save),
    cash: shadow.cash,
    cashText: chenxiMoney(shadow.cash),
    job: shadow.job,
    jobTitle: jobByName(shadow.job).titles[shadow.jobLevel - 1],
    jobLevel: shadow.jobLevel,
    properties,
    holdings,
    handCount: shadow.mapHand.length,
    hand,
    handHidden: !reveal,
  };
}
