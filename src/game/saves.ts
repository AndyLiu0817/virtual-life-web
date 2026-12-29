import { careerLapDefaults } from "../data/career-tuning";
import { cityMinigameIds } from "../data/chenxi-city-minigames";
import { bossSchema, resultSchema, campaignSchema } from "./boss-schema";
import { stockDefaults, stocksSchema } from "./chenxi-stock-schema";
import { economySchema, economyDefaults } from "./chenxi-economy-schema";
import {
  isPartyBeast,
  normalizeBeasts,
  partyBeastSchema,
} from "./beast-party-schema";
import { heroMaxHp } from "./chenxi-gear";
import { chenxiBoard, districtAt } from "../data/chenxi-board";
import { z } from "zod";
import { freshman, jobNames } from "../data/chenxi-jobs";
import { snapshotStage } from "./main-story";
import { isBoardStage, schoolBoards } from "../data/school-board";
import {
  BLOOD_TYPES,
  calculateOpening,
  isBirthday,
  seasonFor,
  zodiacFor,
  type Profile,
} from "./opening";

import { clubStages } from "./clubs";
import { contestEventIds } from "./contests";
import { minigameIds, minigameTiers } from "./minigames";
import { attemptSchema, examPlans, type Attempt } from "./questions";
import { entranceSubjects, majorIds } from "../data/majors";

import { storySchema, storyDefaults } from "./chenxi-story-schema";
import { shadowSchema, shadowDefaults } from "./chenxi-shadow-schema";
import { questSchema, questDefaults } from "./chenxi-quest-schema";
import { ngPlusSchema } from "./chenxi-plus-schema";
import { chenxiTurnLimit } from "./chenxi-ngplus";

import { migrateBattleDeck } from "./battle-deck";
import { isCardId } from "../data/battle-cards";
import {
  mapCardsDefaults,
  mapCardsSchema,
  mapHandSchema,
} from "./map-card-schema";

export const SAVE_VERSION = 1;
export const SLOT_NAMES = [
  "自動存檔",
  "存檔格 1",
  "存檔格 2",
  "存檔格 3",
] as const;
const count = z.number().int().nonnegative();
const stat = count.max(9999);
const nullableId = z.string().min(1).nullable();
const school = z.enum(["elementary", "junior", "high", "university"]);
export const jobLevelSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
]);
const jobName = z.enum(jobNames);
export const battleDefaults = () => ({
  beast: null,
  party: [],
  beastSeq: 0,
  hp: null,
  hand: [],
  cardBox: [],
  starterDeckGranted: false,
  battles: { wins: 0, losses: 0, thugWins: 0, styleWins: 0 },
  weaknesses: 0,
});

const battleCounts = z.object({
  wins: count.default(0),
  losses: count.default(0),
  thugWins: count.default(0),
  styleWins: count.default(0),
});

const tutorialSchema = z.object({
  skipped: z.boolean().default(false),
  dice: z.boolean().default(false),
  stats: z.boolean().default(false),
  fork: z.boolean().default(false),
  cityJob: z.boolean().default(false),
  cityBattle: z.boolean().default(false),
  cityLot: z.boolean().default(false),
  cityGame: z.boolean().default(false),
  cityDistrict: z.boolean().default(false),
  cityMapCard: z.boolean().default(false),
  cityStock: z.boolean().default(false),
});

export const tutorialDefaults = () => tutorialSchema.parse({});

const ownedCardList = z
  .array(z.string())
  .default([])
  .transform((ids): string[] => ids.filter(isCardId));
const saveFields = z.object({
  version: z.literal(SAVE_VERSION),
  updatedAt: z.iso.datetime(),
  gender: z.enum(["boy", "girl"]),
  name: z.string().trim().min(1).max(20),
  birthday: z.object({ month: count, day: count }).refine(isBirthday),
  zodiac: z.string(),
  season: z.string(),
  bloodType: z.enum(bloodTypesKeys()),
  stats: z.object({
    intellect: stat,
    morality: stat,
    charm: stat,
    fitness: stat,
  }),
  cash: count,
  level: count.min(1),
  experience: count,
  cards: z.array(z.string()),
  stage: z.enum([...school.options, "graduated", "earlyExit", "chenxi"]),
  turn: count,
  tutorial: tutorialSchema.default(tutorialDefaults),
  education: school.nullable(),
  hiddenJobUnlock: z.boolean(),
  exams: z.array(z.object({ id: z.string(), correct: count })),
  seenQuestionIds: z.array(z.string()).default([]),
  entranceScores: z
    .record(z.enum(entranceSubjects), count.max(100))
    .nullable()
    .default(null),
  major: z.enum(majorIds).nullable().default(null),
  majorSkillYear: count.nullable().default(null),
  schoolLastGame: z
    .partialRecord(
      z.enum(["junior", "high", "university"]),
      z.enum(minigameIds),
    )
    .default({}),
  entranceAttempt: attemptSchema
    .transform((attempt): Attempt | null =>
      attempt.kind === "gsat" ||
      (attempt.kind === "universityEntrance" &&
        attempt.items.length !== examPlans.universityEntrance.length)
        ? null
        : (attempt as Attempt),
    )
    .refine(
      (attempt) =>
        attempt === null ||
        (attempt.kind === "universityEntrance" &&
          attempt.items.some(({ answer }) => answer === null)),
    )
    .nullable()
    .default(null),
  ending: z
    .enum(["universityExamFail", "universityGraduate"])
    .nullable()
    .default(null),
  stageIntroSeen: z.array(z.enum(["high", "university"])).default([]),
  examResultPending: z.boolean().default(false),
  clubHistory: z
    .array(z.object({ stage: school, clubId: z.string(), visits: count }))
    .default([]),
  clubEventHistory: z.array(z.string()).default([]),
  shopPurchases: z
    .array(
      z.object({
        stage: z.enum(["high", "university"]),
        itemId: z.string(),
        count,
      }),
    )
    .default([]),
  competitions: z
    .array(
      z.union([
        z.object({
          stage: z.enum(clubStages),
          matchNumber: count.min(1),
          event: z.enum(contestEventIds),
          score: z.number().nonnegative(),
          rank: count.min(1).max(4),
          elapsedMs: count.optional(),
        }),
        z.object({ id: z.string(), rank: count.min(1) }),
      ]),
    )
    .default([]),
  minigames: z
    .array(
      z.object({
        stage: z.enum([...school.options, "graduated", "earlyExit", "chenxi"]),
        game: z.enum(minigameIds),
        score: z.number().nonnegative(),
        tier: z.enum(minigameTiers),
        elapsedMs: count.optional(),
        misses: count.optional(),
      }),
    )
    .default([]),
  partner: nullableId.default(null),
  dating: z.boolean().default(false),
  affection: count.max(99).default(0),
  metPartners: z.array(z.string()).default([]),
  completedDates: count.default(0),
  lastDateQuestions: z.array(z.string()).default([]),
  spouse: nullableId.default(null),
  marriage: z
    .object({ turn: count, partner: z.string() })
    .nullable()
    .default(null),
  children: z.array(z.object({ id: z.string(), name: z.string() })),
  deity: z.object({ id: z.string(), remainingTurns: count }).nullable(),
  retrogradeTurns: count,
  turnaroundTurns: count,
  retrogradeRepeated: z.boolean().default(false),
  storyFragments: z
    .array(z.string())
    .default([])
    .transform((ids) => ids.filter((id) => !/^elem-[123]$/.test(id))),
  storyTilesUsed: z
    .array(
      z.object({
        stage: z.enum(["junior", "high", "university"]),
        tile: count,
      }),
    )
    .default([]),
  chenxi: z
    .object({
      lifeEffects: z
        .object({
          skipTurn: z.boolean().default(false),
          doubleSalary: z.boolean().default(false),
        })
        .prefault({}),
      lastGame: z.enum(cityMinigameIds).optional(),
      gameStreak: count.default(0),
      ngPlus: ngPlusSchema,
      beast: partyBeastSchema
        .nullable()
        .default(null)
        .transform((beast) => (beast && isPartyBeast(beast) ? beast : null)),
      party: z.array(partyBeastSchema).default([]),
      beastSeq: count.default(0),
      hp: count.nullable().default(null),
      hand: ownedCardList,
      cardBox: ownedCardList,
      starterDeckGranted: z.boolean().default(false),
      mapHand: mapHandSchema,
      mapCards: mapCardsSchema.default(mapCardsDefaults),
      battles: battleCounts.prefault({}),
      weaknesses: count.max(3).default(0),
      job: jobName.default(freshman),
      jobLevel: jobLevelSchema.default(1),
      history: z.partialRecord(jobName, jobLevelSchema).default({}),
      districts: z
        .record(
          z.string(),
          z.object({
            owner: z.string().min(1),
            level: jobLevelSchema,
            invested: count,
          }),
        )
        .default({}),
      clearedGuardians: z.array(count).default([]),
      debt: count.default(0),
      clues: count.default(0),
      story: storySchema.default(() => storyDefaults()),
      shadow: shadowSchema.default(() => shadowDefaults()),
      introSeen: z.boolean().default(false),
      conditionsAnnounced: z.boolean().default(false),
      lastRerollTurn: count.nullable().default(null),
      hospitalTurns: count.default(0),
      careerLap: z
        .object({
          salary: count.default(0),
          battleWins: count.default(0),
          battleLosses: count.default(0),
          cashAtLap: count.default(0),
        })
        .prefault(careerLapDefaults),
      boss: bossSchema.prefault({}),
      result: resultSchema.prefault({}),
      economy: economySchema.default(() => economyDefaults()),
      stocks: stocksSchema.default(() => stockDefaults()),
      quests: questSchema.default(() => questDefaults()),
    })
    .prefault({})
    .transform((chenxi) => ({
      ...chenxi,
      beast: chenxi.party.length ? null : chenxi.beast,
      party: chenxi.party.filter(isPartyBeast),
    })),
  boardTile: count.default(0),
  previousTile: count.nullable().default(null),
  nextTile: count.nullable().default(null),
});
const saveWithSnapshots = saveFields.extend({
  campaign: campaignSchema.prefault({}),
  chenxiStart: saveFields
    .extend({ stage: z.literal("chenxi") })
    .nullable()
    .default(null),
  stageSnapshots: z
    .object({
      junior: saveFields.extend({ stage: z.literal("junior") }).optional(),
      high: saveFields.extend({ stage: z.literal("high") }).optional(),
      university: saveFields
        .extend({ stage: z.literal("university") })
        .optional(),
    })
    .default({}),
});
const saveSchema = saveWithSnapshots
  .transform((save): z.output<typeof saveWithSnapshots> => {
    for (const snapshot of [
      save,
      save.chenxiStart,
      ...Object.values(save.stageSnapshots),
    ]) {
      if (!snapshot) continue;
      const lastMajor = [...snapshot.exams]
        .reverse()
        .find(({ id }) => id === "gsat" || id === "universityEntrance");
      if (lastMajor?.id === "gsat") snapshot.examResultPending = false;
      snapshot.chenxi = normalizeBeasts(snapshot.chenxi);
      const grantStarter =
        snapshot.stage === "chenxi" && !snapshot.chenxi.starterDeckGranted;
      Object.assign(
        snapshot.chenxi,
        migrateBattleDeck(snapshot.chenxi, grantStarter),
      );
      if (grantStarter) snapshot.chenxi.starterDeckGranted = true;
      const { economy, districts } = snapshot.chenxi;
      for (const [
        key,
        { id, species, level, xp, owner, invested, hp },
      ] of Object.entries(economy.lots)) {
        const tile = Number(key);
        const district = districtAt(tile);
        if (
          district &&
          districts[key]?.owner === owner &&
          species !== "xishu"
        ) {
          economy.lots[key].invested = invested;
          if (hp != null) economy.lots[key].hp = hp;
          else delete economy.lots[key].hp;
          continue;
        }
        delete economy.lots[key];
        delete economy.gear.beastEquipped[id];
        if (owner === "player") {
          economy.beastHouse.push({ id, species, level, xp });
          if (!district) snapshot.cash += invested;
        }
      }
      if (snapshot.chenxi.hp !== null)
        snapshot.chenxi.hp = Math.min(snapshot.chenxi.hp, heroMaxHp(snapshot));
    }
    if (save.stage === "elementary")
      return snapshotStage({
        ...save,
        stage: "junior",
        turn: 0,
        ending: null,
        entranceAttempt: null,
        examResultPending: false,
        boardTile: schoolBoards.junior.start,
        previousTile: null,
        nextTile: null,
      });
    if (save.stage === "chenxi") {
      const { boss, beast, conditionsAnnounced } = save.chenxi;
      if (
        boss.battle &&
        (!beast || boss.battle.beast.species !== beast.species)
      )
        boss.battle = null;
      if (
        !boss.battle &&
        boss.phase !== "cleared" &&
        save.turn >= chenxiTurnLimit(save)
      )
        boss.phase = "failed";
      else if (boss.phase === "locked" && conditionsAnnounced)
        boss.phase = "ready";
      return {
        ...save,
        turn: Math.min(save.turn, chenxiTurnLimit(save)),
        boardTile: chenxiBoard.tiles[save.boardTile]
          ? save.boardTile
          : chenxiBoard.start,
        previousTile:
          save.previousTile !== null &&
          chenxiBoard.tiles[save.previousTile]?.next.includes(save.boardTile)
            ? save.previousTile
            : null,
        // 晨曦市擲骰後才選路，讀檔時清除尚未走出的選擇。
        nextTile: null,
      };
    }
    if (!isBoardStage(save.stage)) return save;
    const board = schoolBoards[save.stage];
    const tile = board.tiles[save.boardTile];
    if (
      save.stage === "high" &&
      save.turn === schoolBoards.junior.turns &&
      !save.stageIntroSeen.includes("high") &&
      !save.clubHistory.some(({ stage }) => stage === "high")
    )
      return {
        ...save,
        turn: 0,
        boardTile: board.start,
        previousTile: null,
        nextTile: null,
      };
    if (!tile) {
      return {
        ...save,
        boardTile: board.start,
        previousTile: null,
        nextTile: null,
      };
    }

    const previous = save.previousTile;
    const previousTile =
      previous !== null &&
      board.tiles[previous]?.next.includes(save.boardTile) &&
      tile.next.some((id) => id !== previous)
        ? previous
        : null;
    const next = save.nextTile;
    const nextTile =
      next !== null && next !== previousTile && tile.next.includes(next)
        ? next
        : null;
    return { ...save, previousTile, nextTile };
  })
  .refine(
    (save) =>
      save.zodiac === zodiacFor(save.birthday)[0] &&
      save.season === seasonFor(save.birthday.month)[0],
  );

function bloodTypesKeys() {
  return Object.keys(BLOOD_TYPES) as (keyof typeof BLOOD_TYPES)[];
}

export type Save = z.infer<typeof saveSchema>;

export function createSave(profile: Profile): Save {
  const { stats, zodiac, season, cash } = calculateOpening(
    profile.birthday,
    profile.bloodType,
  );
  return saveSchema.parse({
    ...profile,
    version: SAVE_VERSION,
    updatedAt: new Date().toISOString(),
    stats,
    zodiac,
    season,
    cash,
    level: 1,
    experience: 0,
    cards: [],
    stage: "junior",
    turn: 0,
    education: null,
    hiddenJobUnlock: false,
    exams: [],
    storyFragments: [],
    clubHistory: [],
    competitions: [],
    partner: null,
    affection: 0,
    spouse: null,
    children: [],
    deity: null,
    retrogradeTurns: 0,
    turnaroundTurns: 0,
  });
}

export const exportSave = (save: Save) =>
  JSON.stringify(saveSchema.parse(save), null, 2);

function isLegacyJuniorExit(data: unknown) {
  if (!data || typeof data !== "object") return;
  const save = data as Record<string, unknown>;
  const attempt = save.entranceAttempt as { kind?: string } | null | undefined;
  if (
    attempt?.kind === "highEntrance" ||
    save.ending === "juniorEarlyExit" ||
    (save.stage === "earlyExit" &&
      save.education !== "high" &&
      save.ending == null) ||
    (save.stage === "high" &&
      save.education === "junior" &&
      save.examResultPending === true &&
      Array.isArray(save.exams) &&
      save.exams.at(-1)?.id === "highEntrance")
  )
    return save;
}

export function importSave(text: string): Save {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("無法讀取存檔。請選擇遊戲匯出的 JSON 檔案。");
  }
  if (
    typeof data === "object" &&
    data !== null &&
    "version" in data &&
    data.version !== SAVE_VERSION
  ) {
    throw new Error("此存檔版本與目前遊戲不相容。");
  }
  const legacy = isLegacyJuniorExit(data);
  const parsed = saveSchema.safeParse(
    legacy
      ? {
          ...legacy,
          stage: "high",
          education: "junior",
          turn: 0,
          boardTile: schoolBoards.high.start,
          previousTile: null,
          nextTile: null,
          ending: null,
          entranceAttempt: null,
          examResultPending: false,
        }
      : data,
  );

  if (!parsed.success) throw new Error("存檔內容不完整或格式不正確。");
  const save = parsed.data;
  save.chenxi.mapCards.closed = Object.fromEntries(
    Object.entries(save.chenxi.mapCards.closed).filter(
      ([tile, until]) =>
        chenxiBoard.tiles[Number(tile)]?.kind === "district" &&
        String(Number(tile)) === tile &&
        until >= save.turn,
    ),
  );
  return legacy ? snapshotStage(save) : save;
}

export function saveStorage(storage: Pick<Storage, "getItem" | "setItem">) {
  const key = (slot: number) => {
    if (!Number.isInteger(slot) || slot < 0 || slot >= SLOT_NAMES.length) {
      throw new RangeError("找不到存檔格。");
    }
    return `virtual-life-web:v3:slot:${slot}`;
  };
  return {
    read(slot: number) {
      const text = storage.getItem(key(slot));
      return text === null ? null : importSave(text);
    },
    write(slot: number, save: Save) {
      storage.setItem(key(slot), exportSave(save));
    },
  };
}
