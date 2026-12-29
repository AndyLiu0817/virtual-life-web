import { describe, expect, it } from "vitest";
import {
  collectSaves,
  collectionAchievements,
  collectionBattleCardIds,
  collectionBeastIds,
  collectionEndings,
  collectionJobs,
  collectionKey,
  collectionMapCardIds,
  collectionSaves,
  collectionSchoolCards,
  collectionStorage,
  emptyCollection,
  mergeCollection,
  readCollection,
  type CollectionGallery,
  type CollectionRecord,
} from "../src/game/collection";
import { basicAttackIds, resonanceIds } from "../src/data/battle-cards";
import { freshman } from "../src/data/chenxi-jobs";
import { chooseClub } from "../src/game/clubs";
import { enterChenxi } from "../src/game/chenxi";
import { story } from "../src/game/main-story";
import { createSave, saveStorage, type Save } from "../src/game/saves";

const junior = createSave({
  gender: "girl",
  name: "小晴",
  birthday: { month: 5, day: 13 },
  bloodType: "A",
});
const city = enterChenxi(junior);
const graduate: Save = {
  ...junior,
  stage: "graduated",
  ending: "universityGraduate",
  education: "university",
};
const fragments = story.map(({ id }) => id);
const shuoxin = { id: "b1", species: "shuoxin", level: 1, xp: 0 } as const;
const beastsFor = (ids: readonly string[]) =>
  Object.fromEntries(ids.map((id) => [id, { bestLevel: 1 }]));
const withCity = (changes: Partial<Save["chenxi"]>): Save => ({
  ...city,
  chenxi: { ...city.chenxi, ...changes },
});
const withBeasts = (...beasts: Save["chenxi"]["party"]) =>
  withCity({ party: beasts });
const memoryStorage = () => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
  };
};

describe("跨局圖鑑", () => {
  it("空白、壞 JSON、未知格式或無法使用 localStorage 時回傳空紀錄", () => {
    const storage = memoryStorage();
    expect(readCollection(() => storage)).toEqual(emptyCollection());
    for (const value of [
      "{",
      "null",
      '{"version":2}',
      '{"version":1,"beasts":null}',
    ]) {
      storage.setItem(collectionKey, value);
      expect(readCollection(() => storage)).toEqual(emptyCollection());
    }
    expect(
      readCollection(() => {
        throw new Error("denied");
      }),
    ).toEqual(emptyCollection());
  });

  it("聯集合併，同種類保留最高值，較低評價不覆蓋較高評價", () => {
    const prior: CollectionRecord = {
      ...emptyCollection(),
      beasts: { shuoxin: { bestLevel: 20 }, mingzhu: { bestLevel: 2 } },
      jobs: { 打工族: 3, 老師: 1 },
      battleCards: ["spark"],
      mapCards: ["shield", "swiftshoes"],
      schoolCards: ["junior-good-01"],
      endings: ["ending-exam-fail"],
      achievements: ["ach-first-step"],
      cosmetics: [],
      bestChenxiGrade: "A",
      stats: { wins: 5, captures: 1, choiceEvents: 4 },
    };
    const next: CollectionRecord = {
      ...emptyCollection(),
      beasts: { shuoxin: { bestLevel: 1 }, mingzhu: { bestLevel: 10 } },
      jobs: { 打工族: 1, 老師: 2 },
      battleCards: ["spark", "resonance"],
      mapCards: ["shield"],
      endings: ["ending-ordinary"],
      achievements: ["ach-work"],
      bestChenxiGrade: "B",
      stats: { wins: 2, captures: 2, choiceEvents: 0 },
    };
    const merged = mergeCollection(prior, next);
    expect(merged).toEqual({
      ...prior,
      beasts: { shuoxin: { bestLevel: 20 }, mingzhu: { bestLevel: 10 } },
      jobs: { 打工族: 3, 老師: 2 },
      battleCards: ["spark", "resonance"],
      endings: ["ending-exam-fail", "ending-ordinary"],
      achievements: ["ach-first-step", "ach-work"],
      stats: { wins: 5, captures: 2, choiceEvents: 4 },
    });
    expect(mergeCollection(merged, next)).toEqual(merged);
    expect(
      mergeCollection(merged, { ...next, bestChenxiGrade: "S" })
        .bestChenxiGrade,
    ).toBe("S");
  });

  it("讀取各存檔格，補登舊版主力、隊伍、靈獸之家、己方駐守、卡匣、職業與結局", () => {
    const { campaign, chenxiStart, stageSnapshots, ...start } = city;
    const storage = memoryStorage();
    const slots = saveStorage(storage);
    slots.write(0, { ...junior, cards: ["junior-good-01", "other"] });
    storage.setItem("virtual-life-web:v3:slot:1", "{");
    const old = withCity({
      beast: { ...shuoxin, level: 19 },
      cardBox: ["resonance_water", "basic_fire"],
      mapHand: ["shield"],
      mapCards: {
        ...city.chenxi.mapCards,
        armed: { id: "twinroll" },
        log: [
          { by: "player", id: "backtrack", turn: 1 },
          { by: "shadow", id: "lawyer", turn: 1 },
        ],
      },
      job: "打工族",
      jobLevel: 2,
      history: { 老師: 3, 打工族: 1 },
      districts: {
        1: { owner: "player", level: 1, invested: 0 },
        4: { owner: "shadow", level: 1, invested: 0 },
      },
      economy: {
        ...city.chenxi.economy,
        beastHouse: [{ id: "b2", species: "nixin", level: 4, xp: 0 }],
        lots: {
          1: {
            id: "b3",
            species: "boleng",
            level: 11,
            xp: 0,
            owner: "player",
            invested: 0,
          },
          4: {
            id: "b4",
            species: "dieyin",
            level: 17,
            xp: 0,
            owner: "shadow",
            invested: 0,
          },
        },
      },
      result: { outcome: "ordinary" },
    });
    slots.write(2, {
      ...old,
      ending: "universityExamFail",
      campaign: { ...campaign, legendary: "captured" },
      chenxiStart: {
        ...start,
        stage: "chenxi",
        chenxi: {
          ...start.chenxi,
          party: [{ ...shuoxin, species: "mingzhu" }],
        },
      },
      stageSnapshots: {
        ...stageSnapshots,
        junior: { ...junior, stage: "junior", cards: ["junior-good-02"] },
      },
    });
    slots.write(3, { ...graduate, storyFragments: fragments });
    const saves = collectionSaves(slots.read);
    expect(saves).toHaveLength(3);
    const record = collectSaves(emptyCollection(), saves);
    expect(record.beasts).toMatchObject({
      shuoxin: { bestLevel: 19 },
      mingzhu: { bestLevel: 1 },
      nixin: { bestLevel: 4 },
      boleng: { bestLevel: 11 },
    });
    expect(record.beasts).toHaveProperty("xishu");
    expect(record.beasts).not.toHaveProperty("dieyin");
    expect(record.battleCards).toContain("resonance_water");
    expect(record.battleCards).not.toContain("basic_fire");
    expect(record.schoolCards).toEqual(["junior-good-01", "junior-good-02"]);
    expect(record.mapCards).toEqual(
      expect.arrayContaining(["shield", "twinroll", "backtrack"]),
    );
    expect(record.mapCards).not.toContain("lawyer");
    expect(record.jobs).toEqual({ 打工族: 2, 老師: 3 });
    expect(record.endings).toEqual([
      "ending-exam-fail",
      "ending-ordinary",
      "ending-true",
    ]);
    expect(collectSaves(record, saves)).toEqual(record);
  });

  it("跨局累計選擇、勝場與收服次數，沒有儲存權限時仍保留當次紀錄", () => {
    const local = memoryStorage();
    const store = collectionStorage(() => local);
    const gallery = { seen: [], trueEndingSeen: false };
    store.update([junior], gallery, { choiceEvents: 1 });
    store.update([], gallery, { wins: 1, captures: 1 });
    expect(
      collectionStorage(() => local).update([city], gallery).record.stats,
    ).toEqual({ choiceEvents: 1, wins: 1, captures: 1 });
    const unavailable = collectionStorage(() => {
      throw new Error("denied");
    });
    expect(
      unavailable.update([junior], gallery).unlocked.map(({ id }) => id),
    ).toContain("ach-first-step");
    expect(unavailable.update([], gallery).record.achievements).toContain(
      "ach-first-step",
    );
  });

  it("收錄項目與遊戲資料一致", () => {
    expect(new Set(collectionBeastIds).size).toBe(11);
    expect(collectionBeastIds).not.toContain("lieleng");
    expect(collectionBeastIds).not.toContain("zhangmu");
    expect(new Set(collectionBattleCardIds).size).toBe(35);
    expect(collectionBattleCardIds).toEqual(
      expect.arrayContaining(resonanceIds),
    );
    expect(
      collectionBattleCardIds.some((id) =>
        basicAttackIds.some((basic) => basic === String(id)),
      ),
    ).toBe(false);
    expect(new Set(collectionMapCardIds).size).toBe(24);
    expect(new Set(collectionSchoolCards.map(({ id }) => id)).size).toBe(120);
    expect(new Set(collectionJobs.map(({ name }) => name)).size).toBe(42);
    expect(collectionJobs[0].name).toBe("打工族");
    expect(collectionJobs.some(({ name }) => name === freshman)).toBe(false);
    expect(Object.keys(collectionEndings)).toHaveLength(5);
  });
});

type Scenario = {
  saves?: Save[];
  record?: Partial<CollectionRecord>;
  gallery?: CollectionGallery;
};
const allJobs = Object.fromEntries(collectionJobs.map(({ name }) => [name, 1]));
const oldCity = { ...city, chenxiStart: null };
const cleared = withCity({ result: { outcome: "cleared" } });
const ordinary = withCity({ result: { outcome: "ordinary" } });
const accepted: Save = {
  ...junior,
  stage: "university",
  examResultPending: false,
};
const cases: Record<string, [Scenario, Scenario?]> = {
  "ach-first-step": [{ saves: [junior] }, { saves: [oldCity] }],
  "ach-junior-club": [
    { saves: [chooseClub(junior, "junior", "study")] },
    { saves: [junior] },
  ],
  "ach-high": [{ saves: [{ ...junior, stage: "high" }] }, { saves: [junior] }],
  "ach-university": [
    { saves: [accepted] },
    { saves: [{ ...accepted, examResultPending: true }] },
  ],
  "ach-exam-fail": [
    { saves: [{ ...city, ending: "universityExamFail" }] },
    {
      saves: [{ ...junior, stage: "earlyExit", ending: "universityExamFail" }],
    },
  ],
  "ach-graduate": [{ saves: [graduate] }, { saves: [accepted] }],
  "ach-true-ending": [
    { gallery: { seen: fragments, trueEndingSeen: true } },
    { saves: [{ ...graduate, storyFragments: fragments }] },
  ],
  "ach-story-all": [
    { gallery: { seen: fragments, trueEndingSeen: false } },
    { gallery: { seen: fragments.slice(1), trueEndingSeen: false } },
  ],
  "ach-love": [
    { saves: [{ ...junior, partner: "partner", dating: true }] },
    { saves: [{ ...junior, partner: "partner" }] },
  ],
  "ach-married": [
    { saves: [{ ...city, spouse: "partner" }] },
    { saves: [{ ...city, partner: "partner", dating: true }] },
  ],
  "ach-work": [{ saves: [city] }, { saves: [graduate] }],
  "ach-first-job": [
    { saves: [withCity({ job: "打工族" })] },
    { saves: [city] },
  ],
  "ach-tier3": [
    {
      record: {
        jobs: { [collectionJobs.find(({ tier }) => tier === 3)!.name]: 1 },
      },
    },
    { record: { jobs: { 打工族: 3 } } },
  ],
  "ach-tier4": [
    { record: { jobs: { 時空行者: 1 } } },
    { record: { jobs: { 靈尊: 3 } } },
  ],
  "ach-lingzun": [
    { record: { jobs: { 靈尊: 1 } } },
    { record: { jobs: { 時空行者: 3 } } },
  ],
  "ach-all-jobs": [
    { record: { jobs: allJobs } },
    { record: { jobs: Object.fromEntries(Object.entries(allJobs).slice(1)) } },
  ],
  "ach-first-beast": [
    { saves: [withBeasts(shuoxin, { ...shuoxin, id: "b2" })] },
    { saves: [withBeasts(shuoxin)] },
  ],
  "ach-evolve": [
    { saves: [withBeasts({ ...shuoxin, level: 10 })] },
    { saves: [withBeasts({ ...shuoxin, level: 9 })] },
  ],
  "ach-beast-all": [
    { record: { beasts: beastsFor(collectionBeastIds) } },
    { record: { beasts: beastsFor(collectionBeastIds.slice(1)) } },
  ],
  "ach-xishu": [
    {
      saves: [
        { ...city, campaign: { ...city.campaign, legendary: "captured" } },
      ],
    },
    { saves: [withBeasts(shuoxin)] },
  ],
  "ach-district": [
    {
      saves: [
        withCity({
          districts: { 1: { owner: "player", level: 1, invested: 0 } },
        }),
      ],
    },
    {
      saves: [
        withCity({
          districts: { 1: { owner: "shadow", level: 1, invested: 0 } },
        }),
      ],
    },
  ],
  "ach-battle-cards": [
    { record: { battleCards: collectionBattleCardIds } },
    { record: { battleCards: collectionBattleCardIds.slice(1) } },
  ],
  "ach-chenxi-clear": [{ saves: [cleared] }, { saves: [ordinary] }],
  "ach-ordinary": [{ saves: [ordinary] }, { saves: [cleared] }],
};

describe("24 個成就", () => {
  it("測試涵蓋所有成就", () => {
    expect(collectionAchievements.map(({ id }) => id)).toEqual(
      Object.keys(cases),
    );
    expect(collectionAchievements).toHaveLength(24);
  });
  it.each(Object.entries(cases))(
    "%s 有各自的達成與未達成案例",
    (id, [positive, negative = {}]) => {
      const run = ({ saves = [], record, gallery }: Scenario) =>
        collectSaves({ ...emptyCollection(), ...record }, saves, gallery)
          .achievements;
      expect(run(positive)).toContain(id);
      expect(run(negative)).not.toContain(id);
    },
  );
});
