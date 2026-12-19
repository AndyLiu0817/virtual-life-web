import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { chenxiTileHandlers } from "../src/chenxi-tiles/registry";
import { chenxiBoard } from "../src/data/chenxi-board";
import { chenxiEvent } from "../src/data/chenxi-economy";
import { chenxiStories } from "../src/data/chenxi-events";
import { enterChenxi } from "../src/game/chenxi";
import { drawChenxiEvent } from "../src/game/chenxi-events";
import { createSave } from "../src/game/saves";

vi.mock("../src/audio", () => ({
  openAudioDialog: vi.fn(),
  playEffect: vi.fn(),
}));

const city = {
  ...enterChenxi(
    createSave({
      name: "小晴",
      gender: "girl",
      birthday: { month: 5, day: 13 },
      bloodType: "A",
    }),
  ),
  cash: 7000,
  stats: { morality: 500, fitness: 500, intellect: 500, charm: 500 },
};
const sequence =
  (...values: number[]) =>
  () =>
    values.shift() ?? 0;
const almostOne = 1 - Number.EPSILON;

describe("晨曦市事件", () => {
  it("神祇門檻與替換舊神祇", () => {
    const initial = { ...city, deity: { id: "guard-lion", remainingTurns: 1 } };
    const result = drawChenxiEvent(
      initial,
      sequence(chenxiEvent.deityChance - 0.0001),
    );
    expect(result.outcome.kind).toBe("deity");
    expect(result.save.deity?.id).not.toBe(initial.deity.id);
    expect(
      drawChenxiEvent(initial, sequence(chenxiEvent.deityChance)).outcome.kind,
    ).toBe("good");
    expect(result.save.experience).toBe(
      city.experience + chenxiEvent.experience,
    );
  });

  it.each([
    [0, 1 / 2],
    [1, 2 / 3],
  ])("轉運 %s 回合的好事門檻", (turnaroundTurns, chance) => {
    const save = { ...city, turnaroundTurns };
    expect(
      drawChenxiEvent(save, sequence(0.9, chance - 0.0001)).outcome.kind,
    ).toBe("good");
    expect(drawChenxiEvent(save, sequence(0.9, chance)).outcome.kind).toBe(
      "bad",
    );
  });

  const cashAmounts = { good: [1800, 4800], bad: [-400, -1200] };
  for (const kind of ["good", "bad"] as const) {
    for (const reward of ["cash", "stat"] as const) {
      it.each([
        [0, 0],
        [1, almostOne],
      ])(`${kind} ${reward} 端點 %s`, (edge, roll) => {
        const index = chenxiStories[kind].findIndex(
          (story) => story.reward === reward,
        );
        const rest = reward === "stat" ? [0, roll] : [roll];
        const { outcome, save } = drawChenxiEvent(
          city,
          sequence(
            0.9,
            kind === "good" ? 0 : 0.9,
            (index + 0.5) / chenxiStories[kind].length,
            ...rest,
          ),
        );
        expect(outcome).toMatchObject({
          kind,
          change: {
            amount:
              reward === "cash"
                ? cashAmounts[kind][edge]
                : chenxiEvent.stat[kind][edge] *
                  chenxiEvent.multiplier *
                  (kind === "good" ? 1 : -1),
          },
        });
        if (reward === "cash")
          expect(save.cash - city.cash).toBe(cashAmounts[kind][edge]);
        expect(save.experience).toBe(city.experience + chenxiEvent.experience);
      });
    }
  }

  it("現金與四維夾在合法範圍", () => {
    const low = {
      ...city,
      cash: 1,
      stats: { morality: 1, fitness: 1, intellect: 1, charm: 1 },
    };
    const high = {
      ...city,
      stats: { morality: 9998, fitness: 9998, intellect: 9998, charm: 9998 },
    };
    expect(drawChenxiEvent(low, sequence(0.9, 0.9, 0.15)).save.cash).toBe(0);
    expect(
      Object.values(drawChenxiEvent(low, sequence(0.9, 0.9)).save.stats),
    ).toContain(0);
    expect(
      Object.values(drawChenxiEvent(high, sequence(0.9, 0, 0.15)).save.stats),
    ).toContain(9999);
  });

  it.each(Object.entries(chenxiEvent.jobStat))(
    "%s 事件職業加成",
    (job, target) => {
      const result = drawChenxiEvent(
        { ...city, chenxi: { ...city.chenxi, job } },
        sequence(0.9),
      );
      expect(result.jobBonus).toEqual({ target, amount: chenxiEvent.jobBonus });
    },
  );

  it("其他職業無加成，護心獅擋下壞事與職業加成", () => {
    expect(drawChenxiEvent(city, sequence(0.9)).jobBonus).toBeUndefined();
    const result = drawChenxiEvent(
      {
        ...city,
        deity: { id: "guard-lion", remainingTurns: 2 },
        chenxi: { ...city.chenxi, job: "老師" },
      },
      sequence(0.9, 0.9),
    );
    expect(result.outcome.kind).toBe("protected");
    expect(result.jobBonus).toBeUndefined();
    expect(result.save.cash).toBe(city.cash);
    expect(result.save.stats).toEqual(city.stats);
  });

  it("20 個原創事件都可使用現有美術，五格都已接線", () => {
    const pool = [...chenxiStories.good, ...chenxiStories.bad];
    expect(new Set(pool.map(({ id }) => id)).size).toBe(20);
    for (const { id, scene, npc } of pool) {
      expect(id).toMatch(/^chenxi-/);
      expect(existsSync(`art/event_${scene}_final.jpg`)).toBe(true);
      expect(existsSync(`src/event-art/npc/${npc}.webp`)).toBe(true);
    }
    for (const tile of [3, 18, 32, 50, 53]) {
      expect(chenxiTileHandlers.get(chenxiBoard.tiles[tile].kind)?.kind).toBe(
        "event",
      );
    }
  });
});
