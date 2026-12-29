import { z } from "zod";
import { cardIds, isCardId } from "../data/battle-cards";
import { partyTuning } from "../data/beast-party";
import { beastRank, isPlayerBeast, starters } from "../data/beasts";
import { bossTuning, ratingTable } from "../data/boss-tuning";
import { fallbackJob, freshman, jobs } from "../data/chenxi-jobs";
import { isMapCardId, mapCardIds } from "../data/map-cards";
import { ownedBattleCards } from "./battle-deck";
import { ownedBeasts } from "./beast-party";
import { isClubId } from "./clubs";
import { schoolStories } from "./events";
import { storyEnding, storyProgress } from "./main-story";
import { SLOT_NAMES, type Save } from "./saves";

export const collectionKey = "vlw-collection-v1";

export const collectionBeastIds = [
  ...partyTuning.wildSpecies,
  "xishu",
] as const;
export const collectionBattleCardIds = cardIds;
export const collectionMapCardIds = mapCardIds;
export const collectionSchoolCards = Object.values(schoolStories).flatMap(
  ({ good, bad }) => [...good, ...bad],
);
const schoolIds = new Set(collectionSchoolCards.map(({ id }) => id));
export const collectionJobs = [
  jobs.find(({ name }) => name === fallbackJob)!,
  ...jobs.filter(({ name }) => name !== freshman && name !== fallbackJob),
];
export const collectionEndings = {
  "ending-exam-fail": "聯考落榜",
  "ending-graduate": "大學畢業",
  "ending-true": "真正結局",
  "ending-chenxi-clear": "晨曦市・擊敗追獵者",
  "ending-ordinary": "平凡人生",
} as const;

const count = z.number().int().nonnegative();
const collectionSchema = z.object({
  version: z.literal(1),
  beasts: z.record(z.string(), z.object({ bestLevel: count.min(1) })),
  battleCards: z.array(z.string()),
  mapCards: z.array(z.string()),
  schoolCards: z.array(z.string()),
  jobs: z.record(z.string(), count.min(1).max(3)),
  endings: z.array(z.string()),
  bestChenxiGrade: z.string().optional(),
  achievements: z.array(z.string()),
  cosmetics: z.array(z.string()).default([]),
  stats: z.object({ wins: count, captures: count, choiceEvents: count }),
});

export type CollectionRecord = z.infer<typeof collectionSchema>;
export const emptyCollection = (): CollectionRecord => ({
  version: 1,
  beasts: {},
  battleCards: [],
  mapCards: [],
  schoolCards: [],
  jobs: {},
  endings: [],
  achievements: [],
  cosmetics: [],
  stats: { wins: 0, captures: 0, choiceEvents: 0 },
});

type StorageAccess = () => Pick<Storage, "getItem" | "setItem">;
export function readCollection(storage: StorageAccess): CollectionRecord {
  try {
    const record = collectionSchema.safeParse(
      JSON.parse(storage().getItem(collectionKey) ?? "null"),
    );
    return record.success ? record.data : emptyCollection();
  } catch {
    return emptyCollection();
  }
}

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];
function higherValues<T>(
  a: Record<string, T>,
  b: Record<string, T>,
  value: (entry: T) => number,
) {
  return Object.fromEntries(
    union(Object.keys(a), Object.keys(b)).map((key) => {
      const useIncoming =
        Object.hasOwn(b, key) &&
        (!Object.hasOwn(a, key) || value(b[key]) > value(a[key]));
      return [key, useIncoming ? b[key] : a[key]];
    }),
  );
}
const gradeRank = (grade?: string) =>
  ratingTable.grades.find(([, name]) => name === grade)?.[2] ?? -1;

export function mergeCollection(
  previous: CollectionRecord,
  incoming: CollectionRecord,
): CollectionRecord {
  return {
    version: 1,
    beasts: higherValues(previous.beasts, incoming.beasts, (b) => b.bestLevel),
    jobs: higherValues(previous.jobs, incoming.jobs, (level) => level),
    battleCards: union(previous.battleCards, incoming.battleCards),
    mapCards: union(previous.mapCards, incoming.mapCards),
    schoolCards: union(previous.schoolCards, incoming.schoolCards),
    endings: union(previous.endings, incoming.endings),
    bestChenxiGrade:
      gradeRank(incoming.bestChenxiGrade) > gradeRank(previous.bestChenxiGrade)
        ? incoming.bestChenxiGrade
        : previous.bestChenxiGrade,
    achievements: union(previous.achievements, incoming.achievements),
    cosmetics: union(previous.cosmetics ?? [], incoming.cosmetics ?? []),
    stats: {
      wins: Math.max(previous.stats.wins, incoming.stats.wins),
      captures: Math.max(previous.stats.captures, incoming.stats.captures),
      choiceEvents: Math.max(
        previous.stats.choiceEvents,
        incoming.stats.choiceEvents,
      ),
    },
  };
}

type SaveCheckpoint = Omit<Save, "campaign" | "chenxiStart" | "stageSnapshots">;
export type CollectionGallery = {
  seen: readonly string[];
  trueEndingSeen: boolean;
};

const allStory = (ids: readonly string[]) => {
  const { count, total } = storyProgress(ids);
  return count === total;
};

const ownedCollectionBeasts = (save: SaveCheckpoint) =>
  ownedBeasts(save)
    .map(({ beast }) => beast)
    .filter(({ species }) => isPlayerBeast(species));

function collectionFromCheckpoint(save: SaveCheckpoint): CollectionRecord {
  const record = emptyCollection();
  const { chenxi } = save;
  const captured = ownedCollectionBeasts(save);
  // At most one owned beast can be the starter handed out by the story.
  const hasPossibleStarter = captured.some(({ species }) =>
    starters.some((starter) => starter === species),
  );
  record.stats.captures = captured.length - Number(hasPossibleStarter);
  record.stats.wins = chenxi.battles.wins;
  for (const { species, level } of [
    ...captured,
    ...(chenxi.beast ? [chenxi.beast] : []),
  ]) {
    if (!isPlayerBeast(species)) continue;
    record.beasts[species] = {
      bestLevel: Math.max(record.beasts[species]?.bestLevel ?? 0, level),
    };
  }

  record.battleCards = ownedBattleCards(chenxi).filter(isCardId);
  const { log, armed } = chenxi.mapCards;
  record.mapCards = [
    ...chenxi.mapHand,
    ...log.filter(({ by }) => by === "player").map(({ id }) => id),
    ...(armed ? [armed.id] : []),
  ].filter(isMapCardId);
  record.schoolCards = save.cards.filter((id) => schoolIds.has(id));
  for (const { name } of collectionJobs) {
    const level = Math.max(
      chenxi.history[name] ?? 0,
      chenxi.job === name ? chenxi.jobLevel : 0,
    );
    if (level) record.jobs[name] = level;
  }
  if (save.ending === "universityExamFail")
    record.endings.push("ending-exam-fail");
  if (save.ending === "universityGraduate")
    record.endings.push(
      storyEnding({ ...save, stage: "graduated" }) === "true"
        ? "ending-true"
        : "ending-graduate",
    );
  if (chenxi.result.outcome === "cleared")
    record.endings.push("ending-chenxi-clear");
  if (chenxi.result.outcome === "ordinary")
    record.endings.push("ending-ordinary");
  return record;
}

const hasTier = (record: CollectionRecord, tier: number) =>
  collectionJobs.some(
    ({ name, tier: jobTier }) =>
      jobTier === tier && Object.hasOwn(record.jobs, name),
  );
const hasStage = (saves: SaveCheckpoint[], stage: Save["stage"]) =>
  saves.some((save) => save.stage === stage);
const hasSchoolProgress = (saves: SaveCheckpoint[]) =>
  saves.some(
    (save) =>
      save.stage === "high" ||
      save.stage === "university" ||
      save.stage === "graduated" ||
      save.ending === "universityExamFail" ||
      save.storyFragments.length > 0 ||
      save.exams.some(({ id }) => id === "universityEntrance" || id === "gsat"),
  );
const hasUniversity = (saves: SaveCheckpoint[]) =>
  saves.some(
    (save) =>
      (save.stage === "university" && !save.examResultPending) ||
      save.stage === "graduated" ||
      (save.education === "university" &&
        (save.exams.some(({ id }) => id === "universityEntrance") ||
          save.storyFragments.length > 0)),
  );

type AchievementContext = {
  record: CollectionRecord;
  saves: SaveCheckpoint[];
  gallery: CollectionGallery;
};
type Achievement = {
  id: string;
  name: string;
  description: string;
  reached: (context: AchievementContext) => boolean;
};
const achievement = (
  id: string,
  name: string,
  description: string,
  reached: Achievement["reached"],
): Achievement => ({ id, name, description, reached });

export const collectionAchievements = [
  achievement(
    "ach-first-step",
    "踏出第一步",
    "進入國中棋盤",
    ({ saves }) => hasStage(saves, "junior") || hasSchoolProgress(saves),
  ),
  achievement(
    "ach-junior-club",
    "社團新鮮人",
    "國中加入任一社團",
    ({ saves }) =>
      saves.some(({ clubHistory }) =>
        clubHistory.some(
          ({ stage, clubId }) => stage === "junior" && isClubId(clubId),
        ),
      ),
  ),
  achievement(
    "ach-high",
    "升上高中",
    "進入高中",
    ({ saves }) =>
      hasStage(saves, "high") ||
      hasUniversity(saves) ||
      saves.some(
        ({ education, ending }) =>
          education === "high" || ending === "universityExamFail",
      ),
  ),
  achievement(
    "ach-university",
    "金榜題名",
    "大學聯考錄取並進入大學",
    ({ saves }) => hasUniversity(saves),
  ),
  achievement(
    "ach-exam-fail",
    "另一條路",
    "聯考落榜後進入晨曦市",
    ({ saves }) =>
      saves.some(
        ({ stage, ending }) =>
          stage === "chenxi" && ending === "universityExamFail",
      ),
  ),
  achievement(
    "ach-graduate",
    "畢業快樂",
    "大學畢業",
    ({ record }) =>
      record.endings.includes("ending-graduate") ||
      record.endings.includes("ending-true"),
  ),
  achievement(
    "ach-true-ending",
    "拼回完整的記憶",
    "看到真正結局",
    ({ gallery }) => gallery.trueEndingSeen,
  ),
  achievement(
    "ach-story-all",
    "記憶收藏家",
    "記憶畫廊集滿 16 片故事碎片",
    ({ gallery }) => allStory(gallery.seen),
  ),
  achievement("ach-love", "心動時刻", "與任一對象交往成功", ({ saves }) =>
    saves.some(
      ({ partner, dating, marriage, spouse }) =>
        !!((partner && dating) || marriage || spouse),
    ),
  ),
  achievement("ach-married", "攜手一生", "結婚", ({ saves }) =>
    saves.some(({ spouse }) => !!spouse),
  ),
  achievement("ach-work", "社會新鮮人", "進入晨曦市", ({ saves }) =>
    hasStage(saves, "chenxi"),
  ),
  achievement(
    "ach-first-job",
    "第一份正職",
    "轉職成任一第 1 層職業",
    ({ record }) => hasTier(record, 1),
  ),
  achievement("ach-tier3", "獨當一面", "轉職成任一第 3 層職業", ({ record }) =>
    hasTier(record, 3),
  ),
  achievement("ach-tier4", "靈能覺醒", "轉職成任一第 4 層職業", ({ record }) =>
    hasTier(record, 4),
  ),
  achievement("ach-lingzun", "登峰造極", "轉職成靈尊", ({ record }) =>
    Object.hasOwn(record.jobs, "靈尊"),
  ),
  achievement(
    "ach-all-jobs",
    "百業達人",
    "解鎖職業圖鑑的 42 種職業",
    ({ record }) =>
      collectionJobs.every(({ name }) => Object.hasOwn(record.jobs, name)),
  ),
  achievement(
    "ach-first-beast",
    "初次相遇",
    "收服第一隻靈獸",
    ({ record }) =>
      record.stats.captures > 0 || Object.hasOwn(record.beasts, "xishu"),
  ),
  achievement("ach-evolve", "長大了", "任一靈獸進化", ({ record }) =>
    collectionBeastIds.some(
      (id) => beastRank(record.beasts[id]?.bestLevel ?? 0, id) > 0,
    ),
  ),
  achievement(
    "ach-beast-all",
    "靈獸博士",
    "解鎖靈獸圖鑑的 11 種靈獸",
    ({ record }) =>
      collectionBeastIds.every((id) => Object.hasOwn(record.beasts, id)),
  ),
  achievement("ach-xishu", "傳說降臨", "收服曦樞", ({ record }) =>
    Object.hasOwn(record.beasts, "xishu"),
  ),
  achievement("ach-district", "地主上路", "買下第一塊街區", ({ saves }) =>
    saves.some(({ chenxi }) =>
      Object.values(chenxi.districts).some(({ owner }) => owner === "player"),
    ),
  ),
  achievement(
    "ach-battle-cards",
    "牌桌上的高手",
    "解鎖戰鬥卡圖鑑的 35 張卡片",
    ({ record }) =>
      collectionBattleCardIds.every((id) => record.battleCards.includes(id)),
  ),
  achievement("ach-chenxi-clear", "追獵者止步", "擊敗追獵者", ({ record }) =>
    record.endings.includes("ending-chenxi-clear"),
  ),
  achievement(
    "ach-ordinary",
    "平凡也是一種幸福",
    "進入平凡人生",
    ({ record }) => record.endings.includes("ending-ordinary"),
  ),
] as const;

const noGallery: CollectionGallery = { seen: [], trueEndingSeen: false };

export function collectSaves(
  previous: CollectionRecord,
  saves: readonly Save[],
  gallery = noGallery,
): CollectionRecord {
  let record = previous;
  const checkpoints: SaveCheckpoint[] = [];
  for (const save of saves) {
    const result = emptyCollection();
    if (save.campaign.legendary === "captured") {
      result.beasts.xishu = { bestLevel: bossTuning.legendary.level };
      result.stats.captures = 1;
    }
    const grade = save.campaign.ratings.chenxi?.grade;
    if (grade) {
      result.bestChenxiGrade = grade;
      // The campaign keeps this rating across replays after a cleared ending.
      result.endings.push("ending-chenxi-clear");
    }
    result.cosmetics = [...(save.campaign.cosmetics ?? [])];
    record = mergeCollection(record, result);
    for (const checkpoint of [
      save,
      save.chenxiStart,
      ...Object.values(save.stageSnapshots),
    ]) {
      if (!checkpoint) continue;
      checkpoints.push(checkpoint);
      record = mergeCollection(record, collectionFromCheckpoint(checkpoint));
    }
  }
  if (gallery.trueEndingSeen)
    record = { ...record, endings: union(record.endings, ["ending-true"]) };
  const achievements = collectionAchievements
    .filter(({ reached }) => reached({ record, saves: checkpoints, gallery }))
    .map(({ id }) => id);
  return { ...record, achievements: union(record.achievements, achievements) };
}

export function collectionSaves(read: (slot: number) => Save | null) {
  return SLOT_NAMES.flatMap((_, slot) => {
    try {
      const save = read(slot);
      return save ? [save] : [];
    } catch {
      return [];
    }
  });
}

export function collectionStorage(storage: StorageAccess) {
  let current = emptyCollection();
  return {
    update(
      saves: readonly Save[],
      gallery: CollectionGallery,
      increments: Partial<CollectionRecord["stats"]> = {},
    ) {
      const previous = mergeCollection(current, readCollection(storage));
      current = collectSaves(
        {
          ...previous,
          stats: {
            wins: previous.stats.wins + (increments.wins ?? 0),
            captures: previous.stats.captures + (increments.captures ?? 0),
            choiceEvents:
              previous.stats.choiceEvents + (increments.choiceEvents ?? 0),
          },
        },
        saves,
        gallery,
      );
      if (JSON.stringify(previous) !== JSON.stringify(current)) {
        try {
          storage().setItem(collectionKey, JSON.stringify(current));
        } catch {
          // Keep the in-memory record usable when storage is unavailable.
        }
      }
      return {
        record: current,
        unlocked: collectionAchievements.filter(
          ({ id }) =>
            current.achievements.includes(id) &&
            !previous.achievements.includes(id),
        ),
      };
    },
  };
}
