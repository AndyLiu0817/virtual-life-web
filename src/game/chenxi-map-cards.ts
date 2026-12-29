import {
  chenxiBoard,
  chenxiRoutes,
  metroStations,
  districtLabel,
} from "../data/chenxi-board";
import { chenxiTileLabels } from "../data/junior";
import { mapCards, type MapCardId } from "../data/map-cards";
import { directions, rollDice, walkStep } from "./board";
import { walkingSteps } from "./deities";
import { isArmedMapCard, type ArmedMapCard } from "./map-card-schema";
import type { Save } from "./saves";

import {
  isTrap,
  resolveTrap,
  trapRestriction,
  type TrapPlay,
} from "./map-card-traps";
import { activateShield, logCard } from "./map-card-state";
import { extraWalkSteps } from "./job-map-skills";

export type MoveCardPlay =
  | { id: ArmedMapCard | "homing" | "metropass" | "shield" }
  | { id: "fixeddice"; steps: number }
  | { id: "backdoor"; tile: number };

export type MapCardPlay = MoveCardPlay | TrapPlay;

export const jobDestinations = chenxiBoard.tiles.flatMap(({ kind }, tile) =>
  kind === "job" ? [tile] : [],
);

export function mapCardRestriction(
  save: Save,
  id: MapCardId,
  available = true,
) {
  if (id !== "shield" && mapCards[id].category === "防禦")
    return "防禦卡不能主動使用，被打到時會自動詢問你。";
  const { armed, usedTurn, extraRoll, frozen, shielded } = save.chenxi.mapCards;
  if (id === "shield" && shielded) return "防護罩已經張開";
  if (frozen) return "你被凍結了，這回合不能出牌";
  if (armed) return "已有一張卡就位中";
  if (usedTurn === save.turn) return "這回合已出過牌";
  if (!available || extraRoll || !save.chenxi.mapHand.includes(id))
    return "現在不能出牌";
  if (isTrap(id))
    return save.chenxi.shadow.active
      ? trapRestriction(save, id, "player")
      : "影還沒登場";
  return "";
}

export function playMapCard(
  save: Save,
  play: MapCardPlay,
  random = Math.random,
) {
  if (mapCardRestriction(save, play.id)) return save;
  if (play.id === "shield") return activateShield(save, "player");
  if (isTrap(play.id))
    return resolveTrap(save, play as TrapPlay, {
      by: "player",
      defense: "decline",
      random,
    }).save;
  if (
    play.id === "fixeddice" &&
    (!Number.isInteger(play.steps) || play.steps < 2 || play.steps > 12)
  )
    return save;
  if (play.id === "backdoor" && !jobDestinations.includes(play.tile))
    return save;
  const { chenxi, turn } = save;
  const mapHand = [...chenxi.mapHand];
  mapHand.splice(mapHand.indexOf(play.id), 1);
  const armed = isArmedMapCard(play.id) ? { id: play.id } : null;
  return logCard(
    {
      ...save,
      chenxi: {
        ...chenxi,
        mapHand,
        mapCards: { ...chenxi.mapCards, usedTurn: turn, armed },
      },
    },
    "player",
    play.id,
  );
}

export function recallMapCard(save: Save) {
  const { chenxi } = save;
  const { armed, log } = chenxi.mapCards;
  if (!armed) return save;
  return {
    ...save,
    chenxi: {
      ...chenxi,
      mapHand: [...chenxi.mapHand, armed.id],
      mapCards: {
        ...chenxi.mapCards,
        usedTurn: null,
        armed: null,
        log: log.filter(
          ({ by, id, turn }) =>
            !(by === "player" && id === armed.id && turn === save.turn),
        ),
      },
    },
  };
}

export const mapCardSteps = (save: Save, steps: number, id?: ArmedMapCard) =>
  walkingSteps(
    save,
    steps + (id === "swiftshoes" ? 3 : 0) + extraWalkSteps(save),
  );

const [main, shortcut] = chenxiRoutes;
const ringLength = main.length - 1;

export function reverseChenxiStep(save: Save, steps: number) {
  const index = shortcut.indexOf(save.boardTile);
  const tile =
    index > 0 && index < shortcut.length - 1
      ? shortcut[index - 1]
      : (save.boardTile + ringLength - 1) % ringLength;
  return {
    save: { ...save, boardTile: tile, previousTile: null, nextTile: null },
    steps: steps - 1,
    reward: 0,
    spouseBonus: 0,
    beastLevelUps: [],
    stationLevelUps: [],
    card: null,
    promotion: null,
  };
}

export function nearestMetro(tile: number) {
  const index = shortcut.indexOf(tile);
  if (index > 0 && index < shortcut.length - 1) tile = shortcut.at(-1)!;
  return Object.keys(metroStations)
    .map(Number)
    .sort(
      (a, b) =>
        ((a - tile + ringLength - 1) % ringLength) -
        ((b - tile + ringLength - 1) % ringLength),
    )[0];
}

export function mapCardDestination(save: Save, play: MapCardPlay) {
  switch (play.id) {
    case "backdoor":
      return play.tile;
    case "homing":
      return chenxiBoard.start;
    case "metropass":
      return nearestMetro(save.boardTile);
    default:
      return null;
  }
}

export function fixedDicePreview(save: Save, count: number) {
  return fixedDiceDestination(save, mapCardSteps(save, count));
}

function fixedDiceDestination(save: Save, steps: number): string {
  for (; steps > 0; steps--) {
    const routes = directions(chenxiBoard, save);
    if (routes.length > 1 && save.nextTile === null) {
      const destinations = routes.map((nextTile) =>
        fixedDiceDestination({ ...save, nextTile }, steps),
      );
      return `${destinations.join("／")}（依岔路而定）`;
    }
    save = walkStep(chenxiBoard, save, steps).save;
  }
  return chenxiTileName(save.boardTile);
}

export function chenxiTileName(tile: number) {
  const kind = chenxiBoard.tiles[tile].kind;
  const label =
    kind === "district"
      ? districtLabel(tile)
      : (metroStations[tile as keyof typeof metroStations] ??
        chenxiTileLabels[kind]);
  return `第 ${tile + 1} 格・${label}`;
}

export function mapCardDice(id?: ArmedMapCard, random = Math.random) {
  const first = rollDice(2, random);
  return id === "twinroll" ? [first, rollDice(2, random)] : [first];
}
