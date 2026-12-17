import { juniorClubTuning } from "../data/school-tuning";
import highClubEvents from "../data/high-club-events.json" with { type: "json" };
import universityClubEvents from "../data/university-club-events.json" with { type: "json" };
import { changeValue, pick, type ValueChange } from "./deities";
import type { Stat } from "./opening";
import type { Save } from "./saves";

export const clubStages = ["junior", "high", "university"] as const;
export type ClubStage = (typeof clubStages)[number];
export const clubStageNames = {
  junior: "國中",
  high: "高中",
  university: "大學",
};

interface Club {
  name: string;
  main: Stat;
  sub: Stat;
  lines: readonly string[];
}

export const clubs = {
  study: {
    name: "研習社",
    main: "intellect",
    sub: "morality",
    lines: [
      "你把筆記借給忘帶課本的同學。他說你的字比課本更像人話。",
      "大家解出一道難題，掌聲小到剛好沒被圖書館阿姨聽見。",
      "你把問題寫滿白板，學姊在角落補上一句：先喝水。",
    ],
  },
  sports: {
    name: "體育社",
    main: "fitness",
    sub: "charm",
    lines: [
      "你跑完最後一圈，還轉身陪同學跑了半圈。兩人都說是散步。",
      "你傳出一記好球，隊友接住後立刻把功勞傳回來。",
      "熱身時你左右不分。大家跟著做，意外多發明一套操。",
    ],
  },
  drama: {
    name: "表演社",
    main: "charm",
    sub: "fitness",
    lines: [
      "道具門打不開，你即興演成忘帶鑰匙。觀眾笑得比預演還大聲。",
      "你扶住快倒的布景，台詞照念。學長說連那棵樹都有戲。",
      "全組蹲著排練小矮人。謝幕前，大腿比台詞更有感情。",
    ],
  },
  service: {
    name: "服務社",
    main: "morality",
    sub: "intellect",
    lines: [
      "你替失物箱做索引。下午，三把傘和一隻便當袋順利回家。",
      "你教學弟摺回收紙箱，他回教你怎麼摺得比你快。",
      "你把值日表排得人人有空。大家一致同意把排表也算值日。",
    ],
  },
  rock: {
    name: "熱音社",
    main: "charm",
    sub: "morality",
    lines: [
      "你把音量轉小，第一次聽清楚隔壁同學寫的副歌。",
      "鼓手漏了一拍，你接了一句即興。大家決定把這段留下來。",
      "演完一起收線。有人發現，最難解的和弦其實是延長線。",
    ],
  },
  chess: {
    name: "棋藝社",
    main: "intellect",
    sub: "fitness",
    lines: [
      "你想出了妙招，順便站起來伸展。對手說你的膝蓋先宣布將軍。",
      "棋子滾到桌下，你一邊蹲著找，一邊把剛才的殘局想通了。",
      "快棋結束後大家去散步，終於輪到人走格子。",
    ],
  },
  photo: {
    name: "攝影社",
    main: "charm",
    sub: "intellect",
    lines: [
      "拍團照時你喊「要放學了」。這次每個人的笑都是真的。",
      "你算好逆光角度。同學看完照片，第一次覺得自己的翹毛很好看。",
      "你蹲了一節下課等光線，拍到一隻搶先下課的麻雀。",
    ],
  },
  scouts: {
    name: "童軍社",
    main: "fitness",
    sub: "morality",
    lines: [
      "你背著整組的水上坡。回程大家替你分擔，連空瓶都有專人護送。",
      "你學會打繩結，也替同學解開把自己綁在背包上的那一個。",
      "你們找到了集合點，還沿路把別人遺落的垃圾一起帶了回來。",
    ],
  },
} satisfies Record<string, Club>;

export type ClubId = keyof typeof clubs;
export const clubIds = Object.keys(clubs) as ClubId[];
export const isClubId = (id: string): id is ClubId => Object.hasOwn(clubs, id);

export function clubChoice(save: Save, stage: ClubStage) {
  if (
    save.stage !== stage ||
    save.clubHistory.some((entry) => entry.stage === stage)
  )
    return;
  const previous = stage === "university" ? ["high", "junior"] : ["junior"];
  const current =
    stage === "junior"
      ? undefined
      : previous
          .map(
            (school) =>
              save.clubHistory.find((entry) => entry.stage === school)?.clubId,
          )
          .find((id): id is ClubId => id !== undefined && isClubId(id));
  return { current, options: clubIds };
}

export function chooseClub(
  save: Save,
  stage: ClubStage,
  clubId?: ClubId,
): Save {
  const choice = clubChoice(save, stage);
  const selected = clubId ?? choice?.current;
  if (!choice || !selected || !isClubId(selected)) return save;
  const clubHistory = [
    ...save.clubHistory,
    { stage, clubId: selected, visits: 0 },
  ];
  return { ...save, clubHistory };
}

export function visitClub(save: Save, random = Math.random) {
  const entry = save.clubHistory.find(({ stage }) => stage === save.stage);
  if (!entry || !isClubId(entry.clubId)) return;
  const club = clubs[entry.clubId];
  const stats = { ...save.stats };
  const subBonus = club.sub === "fitness" || club.sub === "morality" ? 9 : 6;
  const changes = [
    { target: club.main, amount: Math.min(18, 9999 - stats[club.main]) },
    { target: club.sub, amount: Math.min(subBonus, 9999 - stats[club.sub]) },
  ];
  for (const { target, amount } of changes) stats[target] += amount;
  const cash = random() < 0.1 ? 200 : 0;
  return {
    club,
    changes,
    cash,
    scene: entry.visits % 2 === 0 ? "clubroom" : "field",
    text: club.lines[Math.floor(random() * club.lines.length)],
    save: {
      ...save,
      stats,
      cash: save.cash + cash,
      clubHistory: save.clubHistory.map((item) =>
        item === entry ? { ...item, visits: item.visits + 1 } : item,
      ),
    },
  };
}

export const juniorClubChoices = [
  "輕鬆參加",
  "認真練習",
  "拚命衝刺",
  "轉社團",
] as const;
export type JuniorClubChoice = (typeof juniorClubChoices)[number];
export const juniorClub = (save: Save) =>
  save.clubHistory.find(({ stage }) => stage === "junior");

export function playJuniorClubChoice(
  save: Save,
  choice: JuniorClubChoice,
  clubId?: ClubId,
  random = Math.random,
) {
  const entry = juniorClub(save);
  if (save.stage !== "junior" || !entry || !isClubId(entry.clubId)) return;
  const original = clubs[entry.clubId];
  const selected = choice === "轉社團" ? clubId : entry.clubId;
  if (
    !selected ||
    !isClubId(selected) ||
    (choice === "轉社團" && selected === entry.clubId)
  )
    return;
  const { main, sub } = original;
  const tune = juniorClubTuning;
  const effects: ValueChange[] = {
    輕鬆參加: [
      { target: main, amount: tune.easy.main },
      { target: sub, amount: tune.easy.sub },
      { target: "cash" as const, amount: tune.easy.cash },
    ],
    認真練習: [{ target: main, amount: tune.practice }],
    拚命衝刺: [
      { target: main, amount: tune.sprint.main },
      { target: "fitness" as const, amount: tune.sprint.fitness },
    ],
    轉社團: [],
  }[choice];
  let updated = save;
  const changes = effects.map(({ target, amount }) => {
    const result = changeValue(updated, target, amount);
    updated = result.save;
    return result.change;
  });
  const club = clubs[selected];
  return {
    club,
    changes,
    scene: entry.visits % 2 === 0 ? "clubroom" : "field",
    text: pick(club.lines, random),
    save: {
      ...updated,
      clubHistory: save.clubHistory.map((item) =>
        item === entry
          ? { ...item, clubId: selected, visits: item.visits + 1 }
          : item,
      ),
    },
  };
}

const clubEvents = {
  high: highClubEvents,
  university: universityClubEvents,
} as Record<
  "high" | "university",
  {
    id: string;
    title: string;
    text: string;
    scene: string;
    choices: { name: string; result: string; effects: ValueChange[] }[];
  }[]
>;

export function drawClubEvent(save: Save, random = Math.random) {
  if (save.stage !== "high" && save.stage !== "university") return;
  const events = clubEvents[save.stage];
  const recent = save.clubEventHistory.filter((id) =>
    events.some((event) => event.id === id),
  );
  const used = recent.slice(
    Math.floor(recent.length / events.length) * events.length,
  );
  const available = events.filter(
    ({ id }) => id !== recent.at(-1) && !used.includes(id),
  );
  return pick(available, random);
}

export function settleClubEvent(
  save: Save,
  event: NonNullable<ReturnType<typeof drawClubEvent>>,
  choice: number,
) {
  const selected = event.choices[choice];
  if (!selected || !event.id.startsWith(`${save.stage}-club-`)) return;
  const changes: ValueChange[] = [];
  for (const { target, amount } of selected.effects) {
    const bonus =
      amount > 0 && (target === "fitness" || target === "morality")
        ? Math.round(amount * 1.5)
        : amount;
    const applied = changeValue(save, target, bonus);
    save = applied.save;
    changes.push(applied.change);
  }
  return {
    changes,
    text: selected.result,
    save: {
      ...save,
      clubEventHistory: [...save.clubEventHistory, event.id],
      clubHistory: save.clubHistory.map((entry) =>
        entry.stage === save.stage
          ? { ...entry, visits: entry.visits + 1 }
          : entry,
      ),
    },
  };
}
