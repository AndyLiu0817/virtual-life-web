import type { Element } from "./beasts";
import type { OwnedCardId } from "./battle-cards";
import type { MapCardId } from "./map-cards";
import type { MapItem } from "../game/chenxi-items";

// 暫定，待 Andy 試玩後調整。
export const questTuning = {
  maxActive: 2, // 同時最多進行中的委託
  occupyTurns: 8, // 「N 回合內佔領某街區」
  returnTurns: 8, // 「N 回合內回到起點」；虛二一圈約 7–8 回
  shadowTurns: 16, // 打敗影一次的期限
  minigameTurns: 12, // 小遊戲拿到 S 的期限
  captureTurns: 12, // 收服某屬性靈獸的期限
  chainTurns: 12, // 父親線索任務鏈各段期限
  occupyDistrict: "晨光西町",
  captureElement: "火" as Exclude<Element, "傳說">,
  minigameTier: "S" as const,
  clearQuestTarget: 1, // 過關條件：完成幾個委託
  fatherCharmHp: 0.15, // 父親的護符：魔王戰開場靈獸 HP 加成
  fatherClueFallbackItem: "beefnoodle" as MapItem, // 線索已滿時改發的魔王戰道具
  fatherClueFallbackCount: 1,
} as const;

export type QuestKind = "occupy" | "shadow" | "minigame" | "return" | "capture";

export type QuestReward =
  | { kind: "item"; id: MapItem; count: number }
  | { kind: "battleCard"; id: OwnedCardId }
  | { kind: "mapCard"; id: MapCardId }
  | { kind: "clue" }
  | { kind: "charm" };

export type QuestDef = {
  id: string;
  title: string;
  detail: string;
  kind: QuestKind;
  turns: number;
  chain?: number;
  district?: string;
  element?: Exclude<Element, "傳說">;
  rewards: readonly QuestReward[];
};

export const chenxiQuests: readonly QuestDef[] = [
  {
    id: "occupy-west",
    title: "佔領晨光西町",
    detail: `${questTuning.occupyTurns} 回合內佔領晨光西町任一街區。`,
    kind: "occupy",
    turns: questTuning.occupyTurns,
    district: questTuning.occupyDistrict,
    rewards: [{ kind: "item", id: "beefnoodle", count: 1 }],
  },
  {
    id: "beat-shadow",
    title: "打敗影一次",
    detail: `${questTuning.shadowTurns} 回合內在對決中打敗影一次。`,
    kind: "shadow",
    turns: questTuning.shadowTurns,
    rewards: [{ kind: "battleCard", id: "blaze" }],
  },
  {
    id: "minigame-s",
    title: "小遊戲拿到 S",
    detail: `${questTuning.minigameTurns} 回合內任一城市小遊戲拿到 S。`,
    kind: "minigame",
    turns: questTuning.minigameTurns,
    rewards: [{ kind: "mapCard", id: "freeze" }],
  },
  {
    id: "return-start",
    title: "回到起點",
    detail: `${questTuning.returnTurns} 回合內回到起點。`,
    kind: "return",
    turns: questTuning.returnTurns,
    rewards: [{ kind: "item", id: "lunchbox", count: 2 }],
  },
  {
    id: "capture-fire",
    title: "收服火屬性靈獸",
    detail: `${questTuning.captureTurns} 回合內收服一隻火屬性靈獸。`,
    kind: "capture",
    turns: questTuning.captureTurns,
    element: questTuning.captureElement,
    rewards: [{ kind: "battleCard", id: "worldtree" }],
  },
  {
    id: "father-return",
    title: "父親的腳步",
    detail: `${questTuning.chainTurns} 回合內回到起點。蔡伯說，你爸爸以前也總從這裡出門。`,
    kind: "return",
    turns: questTuning.chainTurns,
    chain: 1,
    rewards: [{ kind: "item", id: "lunchbox", count: 1 }],
  },
  {
    id: "father-game",
    title: "夜市裡的外套",
    detail: `${questTuning.chainTurns} 回合內小遊戲拿到 S。有人在夜市見過那件舊外套。`,
    kind: "minigame",
    turns: questTuning.chainTurns,
    chain: 2,
    rewards: [{ kind: "mapCard", id: "freeze" }],
  },
  {
    id: "father-shadow",
    title: "影知道的事",
    detail: `${questTuning.chainTurns} 回合內打敗影一次。他把父親的事藏在對決後面。`,
    kind: "shadow",
    turns: questTuning.chainTurns,
    chain: 3,
    rewards: [{ kind: "clue" }, { kind: "charm" }],
  },
];

export const questById = new Map(
  chenxiQuests.map((quest) => [quest.id, quest]),
);

export const fatherChainIds = chenxiQuests
  .filter((quest) => quest.chain)
  .sort((a, b) => a.chain! - b.chain!)
  .map((quest) => quest.id);
