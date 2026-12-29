import { careerTuning } from "../data/career-tuning";
import { shopDiscount } from "../data/chenxi-economy";
import { jobs } from "../data/chenxi-jobs";
import { partyTuning } from "../data/beast-party";
import { chenxiEvent } from "../data/chenxi-economy";
import { buyPrice, originalPrice } from "./chenxi-shop";
import { jobSalary, propertyCost, salary, toll } from "./chenxi";
import { jobByName } from "../data/chenxi-jobs";
import { captureRate } from "./beast-capture";
import { stockTradeValue } from "./chenxi-stocks";
import { enterChenxi, invest } from "./chenxi";
import { createSave, type Save } from "./saves";
import { bossDamageBonus } from "./boss-battle";
import { commuteRewards } from "../data/chenxi-story";

export type JobSkillHook = {
  skill: string;
  jobs: string[];
  active: (save: Save) => boolean;
};

const city = () =>
  enterChenxi({
    ...createSave({
      name: "技能檢核",
      gender: "girl",
      birthday: { month: 5, day: 13 },
      bloodType: "A",
    }),
    stage: "graduated",
    education: "university",
    ending: "universityGraduate",
    cash: 80_000,
    stats: { intellect: 800, morality: 800, charm: 800, fitness: 800 },
  });

const employed = (job: string, level: 1 | 2 | 3 = 1): Save => {
  const save = city();
  return { ...save, chenxi: { ...save.chenxi, job, jobLevel: level } };
};

export const trapEffectRate = (save: Save, side: "player" | "shadow") =>
  side === "player" &&
  (save.chenxi.job === "消防員" || save.chenxi.job === "靈甲戰士")
    ? careerTuning.trapHalf
    : 1;

export const canPeekRivalHand = (save: Save) =>
  save.chenxi.job === "徵信偵探" && save.chenxi.story.awakened;

export const securityCountersBuyout = (save: Save) =>
  save.chenxi.job === "保全";

export const extraWalkSteps = (save: Save) =>
  save.chenxi.job === "時空行者" || save.chenxi.job === "靈尊"
    ? careerTuning.timeWalkerSteps
    : 0;

export const weaverDamageBonus = (save: Save, psychic: boolean) =>
  psychic && (save.chenxi.job === "織影者" || save.chenxi.job === "靈尊")
    ? careerTuning.weaverDamage
    : 0;

export const spiritMedicHeal = (save: Save) =>
  save.chenxi.job === "靈醫" || save.chenxi.job === "靈尊";

export const canPreviewNextTile = (save: Save) =>
  save.chenxi.job === "預知者" || save.chenxi.job === "靈尊";

export const jobMapSkillHooks: Record<string, JobSkillHook> = {
  街區被搶佔時反擊: {
    skill: "街區被搶佔時反擊",
    jobs: ["保全"],
    active: securityCountersBuyout,
  },
  "主角裝備 8 折": {
    skill: "主角裝備 8 折",
    jobs: ["廚師"],
    active: (save) =>
      buyPrice(save.chenxi.job, { kind: "heroGear", id: "weapon", level: 1 })! <
      originalPrice({ kind: "heroGear", id: "weapon", level: 1 })!,
  },
  "道具店商品 9 折": {
    skill: "道具店商品 9 折",
    jobs: ["門市"],
    active: (save) =>
      buyPrice(save.chenxi.job, { kind: "heal", id: "lunchbox" })! <
      originalPrice({ kind: "heal", id: "lunchbox" })!,
  },
  "街區過路費收入增加 10%": {
    skill: "街區過路費收入增加 10%",
    jobs: ["倉管"],
    active: (save) => {
      const owned = invest(save, 1);
      return (
        toll(owned, 1) >
        toll({ ...owned, chenxi: { ...owned.chenxi, job: "社會新鮮人" } }, 1)
      );
    },
  },
  "主角回復道具 8 折": {
    skill: "主角回復道具 8 折",
    jobs: ["護理師"],
    active: (save) =>
      buyPrice(save.chenxi.job, { kind: "heal", id: "lunchbox" })! <
      originalPrice({ kind: "heal", id: "lunchbox" })!,
  },
  "領薪增加 10%": {
    skill: "領薪增加 10%",
    jobs: ["助理"],
    active: (save) =>
      salary(save) > jobSalary({ ...jobByName("助理"), name: "門市" }, 1),
  },
  "街區加蓋 9 折": {
    skill: "街區加蓋 9 折",
    jobs: ["工程助理"],
    active: (save) => {
      const owned = invest(save, 1);
      return (
        propertyCost(owned, 1)! <
        propertyCost(
          { ...owned, chenxi: { ...owned.chenxi, job: "社會新鮮人" } },
          1,
        )!
      );
    },
  },
  "搭捷運後可多走 1～2 格": {
    skill: "搭捷運後可多走 1～2 格",
    jobs: ["空服員"],
    active: (save) => save.chenxi.job === "空服員",
  },
  陷阱卡效果減半: {
    skill: "陷阱卡效果減半",
    jobs: ["消防員"],
    active: (save) => trapEffectRate(save, "player") === careerTuning.trapHalf,
  },
  戰鬥獎金加成: {
    skill: "戰鬥獎金加成",
    jobs: ["業務"],
    active: (save) => save.chenxi.job === "業務",
  },
  可查看對手手牌: {
    skill: "可查看對手手牌",
    jobs: ["徵信偵探"],
    active: (save) =>
      canPeekRivalHand({
        ...save,
        chenxi: {
          ...save.chenxi,
          story: { ...save.chenxi.story, awakened: true },
        },
      }),
  },
  "主角與靈獸已穿戴的裝備效果增加 5%": {
    skill: "主角與靈獸已穿戴的裝備效果增加 5%",
    jobs: ["修護技工"],
    active: (save) => save.chenxi.job === "修護技工",
  },
  事件四維加成: {
    skill: "事件四維加成",
    jobs: ["美容師", "老師", "偶像", "記者"],
    active: (save) =>
      !!chenxiEvent.jobStat[
        save.chenxi.job as keyof typeof chenxiEvent.jobStat
      ],
  },
  戰鬥額外經驗: {
    skill: "戰鬥額外經驗",
    jobs: ["攝影師"],
    active: (save) => save.chenxi.job === "攝影師",
  },
  收服率加成: {
    skill: "收服率加成",
    jobs: ["研究員"],
    active: (save) => captureRate(save) > partyTuning.captureRate,
  },
  "街區加蓋 8 折": {
    skill: "街區加蓋 8 折",
    jobs: ["工程師"],
    active: (save) => {
      const owned = invest(save, 1);
      return (
        propertyCost(owned, 1)! <
        propertyCost(
          { ...owned, chenxi: { ...owned.chenxi, job: "社會新鮮人" } },
          1,
        )!
      );
    },
  },
  戰敗免扣錢: {
    skill: "戰敗免扣錢",
    jobs: ["社工"],
    active: (save) => save.chenxi.job === "社工",
  },
  股票交易免手續費: {
    skill: "股票交易免手續費",
    jobs: ["程式設計師"],
    active: (save) =>
      stockTradeValue(100, 10, save.chenxi.job, "buy") <
      stockTradeValue(100, 10, "社會新鮮人", "buy"),
  },
  股票交易手續費減半: {
    skill: "股票交易手續費減半",
    jobs: ["會計"],
    active: (save) =>
      stockTradeValue(100, 10, save.chenxi.job, "buy") <
      stockTradeValue(100, 10, "社會新鮮人", "buy"),
  },
  繳交過路費減半: {
    skill: "繳交過路費減半",
    jobs: ["房仲"],
    active: (save) => {
      const owned = invest(
        { ...save, chenxi: { ...save.chenxi, job: "社會新鮮人" } },
        1,
      );
      const rival = {
        ...owned,
        chenxi: {
          ...owned.chenxi,
          districts: {
            ...owned.chenxi.districts,
            1: { ...owned.chenxi.districts[1], owner: "shadow" },
          },
        },
      };
      return (
        toll(rival, 1, "shadow", "房仲") <
        toll(rival, 1, "shadow", "社會新鮮人")
      );
    },
  },
  "每 5 回合可重擲骰子一次": {
    skill: "每 5 回合可重擲骰子一次",
    jobs: ["職業運動員"],
    active: (save) => save.chenxi.job === "職業運動員",
  },
  "靈獸裝備 8 折": {
    skill: "靈獸裝備 8 折",
    jobs: ["造型師"],
    active: (save) =>
      buyPrice(save.chenxi.job, { kind: "beastGear", id: "claw", level: 1 })! <
      originalPrice({ kind: "beastGear", id: "claw", level: 1 })!,
  },
  戰前補血: {
    skill: "戰前補血",
    jobs: ["特勤警察"],
    active: (save) => save.chenxi.job === "特勤警察",
  },
  住院回合減半: {
    skill: "住院回合減半",
    jobs: ["醫師"],
    active: (save) => save.chenxi.job === "醫師",
  },
  "街區過路費收入增加 50%": {
    skill: "街區過路費收入增加 50%",
    jobs: ["律師"],
    active: (save) => {
      const owned = invest(save, 1);
      return (
        toll(owned, 1) >
        toll({ ...owned, chenxi: { ...owned.chenxi, job: "社會新鮮人" } }, 1)
      );
    },
  },
  小遊戲獎勵加倍: {
    skill: "小遊戲獎勵加倍",
    jobs: ["電競選手"],
    active: (save) => save.chenxi.job === commuteRewards.jobDouble,
  },
  經過起點領目前月薪一半的股利: {
    skill: "經過起點領目前月薪一半的股利",
    jobs: ["創業家"],
    active: (save) => save.chenxi.job === "創業家",
  },
  "薪水抵債時多抵 20%": {
    skill: "薪水抵債時多抵 20%",
    jobs: ["會計師"],
    active: (save) => save.chenxi.job === "會計師",
  },
  平常戰開始時對手攻擊降低一階: {
    skill: "平常戰開始時對手攻擊降低一階",
    jobs: ["心理師"],
    active: (save) => save.chenxi.job === "心理師",
  },
  增加步數: {
    skill: "增加步數",
    jobs: ["時空行者"],
    active: (save) => extraWalkSteps(save) > 0,
  },
  收買折扣: {
    skill: "收買折扣",
    jobs: ["馭獸師"],
    active: (save) => captureRate(save) > partyTuning.captureRate,
  },
  "對靈能對手傷害增加 15%，較易識破陷害與監視": {
    skill: "對靈能對手傷害增加 15%，較易識破陷害與監視",
    jobs: ["織影者"],
    active: (save) =>
      weaverDamageBonus(save, true) === careerTuning.weaverDamage,
  },
  駐守加成: {
    skill: "駐守加成",
    jobs: ["靈域守"],
    active: (save) => save.chenxi.job === "靈域守",
  },
  陷害效果減半: {
    skill: "陷害效果減半",
    jobs: ["靈甲戰士"],
    active: (save) => trapEffectRate(save, "player") === careerTuning.trapHalf,
  },
  回復生命: {
    skill: "回復生命",
    jobs: ["靈醫"],
    active: spiritMedicHeal,
  },
  查看下一格: {
    skill: "查看下一格",
    jobs: ["預知者"],
    active: canPreviewNextTile,
  },
  "七宗罪地圖魔王戰傷害增加 15%，較易揭開隱藏弱點": {
    skill: "七宗罪地圖魔王戰傷害增加 15%，較易揭開隱藏弱點",
    jobs: ["鎮罪使"],
    active: (save) => bossDamageBonus(save) > 0,
  },
  同時擁有兩種練滿的靈能地圖技: {
    skill: "同時擁有兩種練滿的靈能地圖技",
    jobs: ["靈尊"],
    active: (save) => extraWalkSteps(save) > 0 && spiritMedicHeal(save),
  },
};

export function jobSkillCoverage() {
  return jobs
    .filter((job) => job.skill)
    .map((job) => ({
      job: job.name,
      skill: job.skill!,
      hook: jobMapSkillHooks[job.skill!],
    }));
}

export function skillProbeSave(job: string) {
  return employed(job);
}

export { shopDiscount };
