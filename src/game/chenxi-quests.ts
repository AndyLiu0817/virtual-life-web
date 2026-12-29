import { beasts } from "../data/beasts";
import { chenxiBoard, districts } from "../data/chenxi-board";
import { shopItems } from "../data/chenxi-economy";
import {
  chenxiQuests,
  fatherChainIds,
  questById,
  questTuning,
  type QuestDef,
  type QuestReward,
} from "../data/chenxi-quests";
import { battleCards } from "../data/battle-cards";
import { mapCards } from "../data/map-cards";
import { grantCard } from "./card-draw";
import { occupyCount } from "./chenxi-progress";
import {
  questDefaults,
  type ActiveQuest,
  type QuestState,
} from "./chenxi-quest-schema";
import { nextClue } from "./chenxi-story";
import { ownedBeasts } from "./beast-party";
import type { Save } from "./saves";
import type { Tier } from "./chenxi-commute";

export type QuestNotice = {
  title: string;
  detail: string;
  clueScenes?: ReturnType<typeof nextClue>;
};

export function withQuests(save: Save, changes: Partial<QuestState>): Save {
  return {
    ...save,
    chenxi: {
      ...save.chenxi,
      quests: { ...save.chenxi.quests, ...changes },
    },
  };
}

export function completedQuestCount(save: Save) {
  return save.chenxi.quests.completed.length;
}

export function fatherChainComplete(save: Save) {
  return save.chenxi.quests.chainComplete;
}

export function hasFatherCharm(save: Save) {
  return save.chenxi.quests.fatherCharm;
}

export function recordMinigameTier(save: Save, tier: Tier): Save {
  const quests = save.chenxi.quests ?? questDefaults();
  return withQuests(save, {
    lastMinigameTier: tier,
    minigameS: quests.minigameS + Number(tier === questTuning.minigameTier),
  });
}

function nextChainQuest(save: Save) {
  const { completed } = save.chenxi.quests;
  return fatherChainIds.find((id) => !completed.includes(id));
}

function occupyTarget(save: Save, preferred: string) {
  const preferredDistrict = districts.find(({ name }) => name === preferred);
  if (
    preferredDistrict &&
    occupyCount(save, preferred) < preferredDistrict.tiles.length
  )
    return preferred;
  return (
    districts.find(({ name, tiles }) => occupyCount(save, name) < tiles.length)
      ?.name ?? preferred
  );
}

function snapshotQuest(save: Save, quest: QuestDef): ActiveQuest {
  const district =
    quest.kind === "occupy"
      ? occupyTarget(save, quest.district ?? questTuning.occupyDistrict)
      : undefined;
  return {
    id: quest.id,
    acceptedTurn: save.turn,
    deadlineTurn: save.turn + quest.turns,
    shadowWins: save.chenxi.shadow.wins,
    minigameS: save.chenxi.quests.minigameS,
    beastIds: ownedBeasts(save).map(({ beast }) => beast.id),
    occupyOwned: district ? occupyCount(save, district) : 0,
    leftStart: save.boardTile !== chenxiBoard.start,
    district,
  };
}

export function availableQuests(save: Save): QuestDef[] {
  const { active, completed } = save.chenxi.quests;
  if (active.length >= questTuning.maxActive) return [];
  const taken = new Set([...active.map(({ id }) => id), ...completed]);
  const chainId = nextChainQuest(save);
  return chenxiQuests.filter((quest) => {
    if (taken.has(quest.id) || active.some((item) => item.id === quest.id))
      return false;
    if (quest.chain) return quest.id === chainId;
    return true;
  });
}

export function canAcceptQuest(save: Save, id: string) {
  return availableQuests(save).some((quest) => quest.id === id);
}

export function acceptQuest(save: Save, id: string): Save {
  const quest = questById.get(id);
  if (!quest || !canAcceptQuest(save, id)) return save;
  const active = [...save.chenxi.quests.active, snapshotQuest(save, quest)];
  return withQuests(save, {
    active,
    failed: save.chenxi.quests.failed.filter((failed) => failed !== id),
  });
}

function capturedElement(save: Save, quest: ActiveQuest, element: string) {
  return ownedBeasts(save).some(({ beast }) => {
    if (quest.beastIds.includes(beast.id)) return false;
    const species = beasts[beast.species as keyof typeof beasts];
    return species?.element === element;
  });
}

function questDone(save: Save, active: ActiveQuest, quest: QuestDef) {
  if (quest.kind === "occupy")
    return (
      occupyCount(save, active.district ?? quest.district ?? "") >
      active.occupyOwned
    );
  if (quest.kind === "shadow")
    return save.chenxi.shadow.wins > active.shadowWins;
  if (quest.kind === "minigame")
    return save.chenxi.quests.minigameS > active.minigameS;
  if (quest.kind === "return")
    return active.leftStart && save.boardTile === chenxiBoard.start;
  if (quest.kind === "capture")
    return capturedElement(
      save,
      active,
      quest.element ?? questTuning.captureElement,
    );
  return false;
}

function grantItems(save: Save, id: keyof typeof shopItems, count: number) {
  const items = save.chenxi.economy.items;
  return {
    ...save,
    chenxi: {
      ...save.chenxi,
      economy: {
        ...save.chenxi.economy,
        items: { ...items, [id]: items[id] + count },
      },
    },
  };
}

function applyReward(
  save: Save,
  reward: QuestReward,
): { save: Save; text: string; clueScenes?: ReturnType<typeof nextClue> } {
  if (reward.kind === "item")
    return {
      save: grantItems(save, reward.id, reward.count),
      text: `${shopItems[reward.id].name} ×${reward.count}`,
    };
  if (reward.kind === "battleCard")
    return {
      save: grantCard(save, { kind: "battle", id: reward.id }),
      text: `戰鬥卡「${battleCards[reward.id].name}」`,
    };
  if (reward.kind === "mapCard")
    return {
      save: grantCard(save, { kind: "map", id: reward.id }),
      text: `地圖卡「${mapCards[reward.id].name}」`,
    };
  if (reward.kind === "charm")
    return {
      save: withQuests(save, { fatherCharm: true }),
      text: "父親的護符",
    };
  const clue = nextClue(save);
  if (clue)
    return {
      save: clue.save,
      text: "父親線索",
      clueScenes: clue,
    };
  return {
    save: grantItems(
      save,
      questTuning.fatherClueFallbackItem,
      questTuning.fatherClueFallbackCount,
    ),
    text: `${shopItems[questTuning.fatherClueFallbackItem].name} ×${questTuning.fatherClueFallbackCount}`,
  };
}

function rewardText(rewards: readonly QuestReward[]) {
  return rewards
    .map((reward) => {
      if (reward.kind === "item")
        return `${shopItems[reward.id].name} ×${reward.count}`;
      if (reward.kind === "battleCard")
        return `戰鬥卡「${battleCards[reward.id].name}」`;
      if (reward.kind === "mapCard")
        return `地圖卡「${mapCards[reward.id].name}」`;
      if (reward.kind === "charm") return "父親的護符";
      return "父親線索";
    })
    .join("、");
}

export function questRewardPreview(quest: QuestDef) {
  return rewardText(quest.rewards);
}

export function remainingTurns(save: Save, active: ActiveQuest) {
  return Math.max(0, active.deadlineTurn - save.turn);
}

export function activeQuestLines(save: Save) {
  return (save.chenxi.quests?.active ?? []).map((active) => {
    const quest = questById.get(active.id);
    const title = quest?.title ?? active.id;
    return `${title}（剩 ${remainingTurns(save, active)} 回）`;
  });
}

function markLeftStart(save: Save): Save {
  if (save.boardTile === chenxiBoard.start) return save;
  const active = save.chenxi.quests.active.map((quest) =>
    quest.leftStart ? quest : { ...quest, leftStart: true },
  );
  return withQuests(save, { active });
}

export function evaluateQuests(
  save: Save,
  { deadlines = false }: { deadlines?: boolean } = {},
): { save: Save; notices: QuestNotice[] } {
  if (!save.chenxi.quests) return { save, notices: [] };
  save = markLeftStart(save);
  const notices: QuestNotice[] = [];
  const remaining: ActiveQuest[] = [];
  const completed = [...save.chenxi.quests.completed];
  const failed = [...save.chenxi.quests.failed];

  for (const active of save.chenxi.quests.active) {
    const quest = questById.get(active.id);
    if (!quest) continue;
    if (questDone(save, active, quest)) {
      const texts: string[] = [];
      let clueScenes: ReturnType<typeof nextClue> | undefined;
      for (const reward of quest.rewards) {
        const granted = applyReward(save, reward);
        save = granted.save;
        texts.push(granted.text);
        clueScenes ??= granted.clueScenes ?? undefined;
      }
      completed.push(quest.id);
      notices.push({
        title: `委託完成・${quest.title}`,
        detail: `獲得${texts.join("、")}。`,
        clueScenes,
      });
      continue;
    }
    if (deadlines && save.turn >= active.deadlineTurn) {
      failed.push(quest.id);
      notices.push({
        title: `委託逾期・${quest.title}`,
        detail: "期限已過，這張委託從看板收回。之後還可以再接。",
      });
      continue;
    }
    remaining.push(active);
  }

  save = withQuests(save, { active: remaining, completed, failed });
  if (
    !save.chenxi.quests.chainComplete &&
    fatherChainIds.every((id) => completed.includes(id))
  ) {
    save = withQuests(save, { chainComplete: true });
    notices.push({
      title: "父親線索・任務鏈完成",
      detail: "蔡伯把一枚舊護符交給你。魔王來的那一晚，這段追查會被提起。",
    });
  }
  return { save, notices };
}
