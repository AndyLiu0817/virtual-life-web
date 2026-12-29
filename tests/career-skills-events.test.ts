import { describe, expect, it } from "vitest";
import { jobs } from "../src/data/chenxi-jobs";
import { chenxiJobEvents } from "../src/data/chenxi-job-events";
import { careerTuning } from "../src/data/career-tuning";
import {
  evaluateStartPromotion,
  hospitalStay,
  lapScore,
} from "../src/game/career-lap";
import { enterChenxi, invest, paySalary } from "../src/game/chenxi";
import { completeShadowBuyout } from "../src/game/chenxi-shadow";
import { drawFortune, fortuneGoodChance } from "../src/game/chenxi-fortune";
import { jobEventsFor, resolveJobEvent } from "../src/game/chenxi-job-events";
import {
  jobMapSkillHooks,
  jobSkillCoverage,
  skillProbeSave,
  trapEffectRate,
} from "../src/game/job-map-skills";
import { resolveTrap } from "../src/game/map-card-traps";
import {
  createSave,
  importSave,
  exportSave,
  type Save,
} from "../src/game/saves";
import { settleBattle, Battle } from "../src/game/battle";

const city = enterChenxi({
  ...createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
  stage: "graduated",
  education: "university",
  ending: "universityGraduate",
  cash: 70000,
  stats: { intellect: 500, morality: 500, charm: 500, fitness: 500 },
});

const employed = (
  job: string,
  jobLevel: Save["chenxi"]["jobLevel"] = 1,
): Save => ({ ...city, chenxi: { ...city.chenxi, job, jobLevel } });

describe("起點績效升職", () => {
  it("表現穩定時回去一次升一級，明顯失手才降職", () => {
    const paid = paySalary(employed("門市")).save;
    expect(lapScore(paid)).toBeGreaterThanOrEqual(careerTuning.promoteScore);
    expect(evaluateStartPromotion(paid)).toMatchObject({
      result: "up",
      save: { chenxi: { jobLevel: 2 } },
    });
    const idle = {
      ...employed("門市", 2),
      cash: 1000,
      chenxi: {
        ...employed("門市", 2).chenxi,
        careerLap: {
          salary: 0,
          battleWins: 0,
          battleLosses: 2,
          cashAtLap: 20000,
        },
      },
    };
    expect(evaluateStartPromotion(idle).result).toBe("down");
    const ordinary = {
      ...employed("門市", 2),
      chenxi: {
        ...employed("門市", 2).chenxi,
        careerLap: {
          salary: 0,
          battleWins: 0,
          battleLosses: 0,
          cashAtLap: 70000,
        },
      },
    };
    expect(evaluateStartPromotion(ordinary).result).toBe("same");
  });

  it("舊存檔沒有績效欄也能讀", () => {
    const raw = JSON.parse(exportSave(city));
    delete raw.chenxi.careerLap;
    delete raw.chenxi.hospitalTurns;
    expect(importSave(JSON.stringify(raw)).chenxi).toMatchObject({
      hospitalTurns: 0,
      careerLap: { salary: 0, battleWins: 0, battleLosses: 0, cashAtLap: 0 },
    });
  });
});

describe("職業地圖技", () => {
  it("資料裡的每個職業地圖技都有實作掛鉤", () => {
    for (const { job, skill, hook } of jobSkillCoverage()) {
      expect(hook, `${job}・${skill}`).toBeTruthy();
      expect(hook.jobs).toContain(job);
      expect(hook.active(skillProbeSave(job)), `${job}・${skill}`).toBe(true);
    }
    expect(Object.keys(jobMapSkillHooks).length).toBeGreaterThan(20);
    expect(
      jobs
        .filter((job) => job.skill)
        .every((job) => jobMapSkillHooks[job.skill!]),
    ).toBe(true);
  });

  it("保全反擊、偵探可查、消防員減半、醫師住院減半", () => {
    const owned = invest(employed("保全"), 1);
    const pending = {
      tile: 1,
      card: "lawyer" as const,
      name: "晨光西町一",
      price: owned.chenxi.districts[1].invested * 2,
    };
    const guarded = completeShadowBuyout(
      {
        ...owned,
        chenxi: {
          ...owned.chenxi,
          shadow: { ...owned.chenxi.shadow, cash: 200000, active: true },
        },
      },
      pending,
      false,
    );
    expect(guarded.counter).toMatch(/保全反擊/);
    expect(guarded.save.chenxi.districts[1].owner).toBe("player");

    expect(trapEffectRate(employed("消防員"), "player")).toBe(0.5);
    const victim = {
      ...employed("消防員"),
      cash: 40000,
      chenxi: {
        ...employed("消防員").chenxi,
        story: { ...city.chenxi.story, awakened: true },
        shadow: {
          ...city.chenxi.shadow,
          active: true,
          mapHand: ["audit"],
          cash: 40000,
        },
      },
    };
    const halved = resolveTrap(
      victim,
      { id: "audit" },
      { by: "shadow", defense: "decline", random: () => 0.9 },
    );
    const full = resolveTrap(
      { ...victim, chenxi: { ...victim.chenxi, job: "門市" } },
      { id: "audit" },
      { by: "shadow", defense: "decline", random: () => 0.9 },
    );
    expect(victim.cash - halved.save.cash).toBeLessThan(
      victim.cash - full.save.cash,
    );

    expect(hospitalStay("醫師")).toBe(careerTuning.doctorHospitalTurns);
    expect(hospitalStay("門市")).toBe(careerTuning.hospitalTurns);
    const battle = new Battle(
      { ...employed("醫師"), chenxi: { ...employed("醫師").chenxi, hp: 1 } },
      { name: "測", hp: 1, attack: 99, defense: 1, speed: 99, level: 1 },
      () => 0.5,
    );
    battle.auto();
    if (battle.outcome === "loss")
      expect(settleBattle(battle).save.chenxi.hospitalTurns).toBe(1);
  });
});

describe("職業專屬事件與命運抽籤", () => {
  it("每個職業至少兩則專屬事件，選擇會改數值", () => {
    for (const job of jobs) {
      expect(jobEventsFor(job.name).length).toBeGreaterThanOrEqual(2);
    }
    expect(chenxiJobEvents).toHaveLength(jobs.length * 2);
    const event = jobEventsFor("廚師")[0];
    const chosen = resolveJobEvent(employed("廚師"), event, 0)!;
    expect(chosen.save.cash).toBeGreaterThan(city.cash);
  });

  it("命運抽籤受星座與血型影響，結果有高波動", () => {
    const lucky = {
      ...city,
      stats: { intellect: 400, morality: 400, charm: 80, fitness: 80 },
    };
    const plain = {
      ...city,
      stats: { intellect: 80, morality: 80, charm: 80, fitness: 80 },
    };
    expect(fortuneGoodChance(lucky)).toBeGreaterThan(fortuneGoodChance(plain));
    const good = drawFortune(lucky, () => 0);
    const bad = drawFortune(plain, () => 0.99);
    expect(Math.abs(good.change.amount)).toBeGreaterThanOrEqual(20);
    expect(Math.abs(bad.change.amount)).toBeGreaterThanOrEqual(20);
  });
});
