import { expect, it } from "vitest";
import { choiceEvents } from "../src/data/choice-events";
import junior from "../src/data/junior-events.json";
import high from "../src/data/high-events.json";
import university from "../src/data/university-events.json";
import { chenxiLifeEvents } from "../src/data/chenxi-life-events";
import {
  choiceAvailability,
  drawEvent,
  drawEventChoices,
  resolveChoiceEvent,
} from "../src/game/events";
import { drawLifeEvent } from "../src/game/chenxi-life-events";
import {
  createSave,
  exportSave,
  importSave,
  type Save,
} from "../src/game/saves";

const opening = createSave({
  name: "小晴",
  gender: "girl",
  birthday: { month: 5, day: 13 },
  bloodType: "A",
});
const player: Save = {
  ...opening,
  stage: "chenxi",
  cash: 50_000,
  stats: { intellect: 400, morality: 200, charm: 200, fitness: 300 },
  chenxi: {
    ...opening.chenxi,
    party: [{ id: "b1", species: "shuoxin", level: 1, xp: 0 }],
  },
};

function draws(...values: number[]) {
  return () => values.shift() ?? 0;
}

it("42 則都有既有事件、兩個選項、沒錢時也能選至少一個", () => {
  const all = Object.keys(choiceEvents);
  expect(all).toHaveLength(42);
  const broke = { ...opening, cash: 0 };
  for (const stories of [junior, high, university]) {
    for (const kind of ["good", "bad"] as const) {
      expect(stories[kind].filter(({ id }) => choiceEvents[id])).toHaveLength(
        5,
      );
    }
  }
  expect(chenxiLifeEvents.filter(({ id }) => choiceEvents[id])).toHaveLength(
    12,
  );
  for (const id of all) {
    const options = choiceEvents[id]!;
    expect(options).toHaveLength(2);
    expect(options.some((choice) => !choiceAvailability(broke, choice))).toBe(
      true,
    );
  }
});

it("每個選項套用指定數值及文字，原本的結果保留由原事件處理", () => {
  for (const options of Object.values(choiceEvents)) {
    for (const [index, choice] of options!.entries()) {
      const result = resolveChoiceEvent(player, options!, index);
      if ("original" in choice) {
        expect(result).toEqual({ save: player, original: true });
        continue;
      }
      const expected =
        "condition" in choice ? choice.condition.success : choice.result;
      expect(result).toMatchObject({
        text: expected.text,
        changes: Object.entries(expected.changes).map(([target, amount]) => ({
          target,
          amount,
        })),
      });
      expect(result!.save.cash).toBe(
        player.cash + (expected.changes.cash ?? 0),
      );
      for (const stat of Object.keys(player.stats) as (keyof Save["stats"])[])
        expect(result!.save.stats[stat]).toBe(
          player.stats[stat] + (expected.changes[stat] ?? 0),
        );
    }
  }
});

it("付費與靈獸限制會阻擋結算，保留付不清時的備用選項", () => {
  const milkTea = choiceEvents["junior-bad-09"]!;
  expect(choiceAvailability({ ...player, cash: 399 }, milkTea[0])).toBe(
    "現金不足",
  );
  expect(resolveChoiceEvent({ ...player, cash: 399 }, milkTea, 0)).toBeNull();
  expect(
    resolveChoiceEvent({ ...player, cash: 400 }, milkTea, 0)?.save.cash,
  ).toBe(0);
  const veterinarian = choiceEvents["chenxi-life-11"]!;
  expect(choiceAvailability(opening, veterinarian[0])).toBe("沒有靈獸");
  expect(choiceAvailability(player, veterinarian[0])).toBeUndefined();
  for (const id of ["university-bad-18", "chenxi-life-6"]) {
    const options = choiceEvents[id]!;
    const broke = { ...player, cash: 100 };
    expect(resolveChoiceEvent(broke, options, 0)).toBeNull();
    expect(resolveChoiceEvent(broke, options, 1)).toMatchObject({
      save: { cash: 0 },
      changes: expect.arrayContaining([{ target: "cash", amount: -100 }]),
    });
  }
});

it("四維沿用零、9,999 與學生體能原有的下限", () => {
  const reward = choiceEvents["junior-good-12"]!;
  expect(
    resolveChoiceEvent(
      { ...player, stats: { ...player.stats, morality: 9998 } },
      reward,
      1,
    ),
  ).toMatchObject({
    changes: [
      { target: "morality", amount: 1 },
      { target: "intellect", amount: 6 },
    ],
  });
  expect(
    resolveChoiceEvent(
      { ...player, stats: { ...player.stats, morality: 1 } },
      reward,
      0,
    ),
  ).toMatchObject({
    changes: [
      { target: "cash", amount: 500 },
      { target: "morality", amount: -1 },
    ],
  });
  expect(
    resolveChoiceEvent(opening, choiceEvents["junior-good-05"]!, 0),
  ).toMatchObject({
    changes: [
      { target: "charm", amount: 16 },
      { target: "fitness", amount: 0 },
    ],
  });
});

it("體能 299／300 與智力 399／400 分別結算指定分支", () => {
  const pipes = choiceEvents["chenxi-life-8"]!;
  const proposal = choiceEvents["chenxi-life-32"]!;
  expect(
    resolveChoiceEvent(
      { ...player, stats: { ...player.stats, fitness: 299 } },
      pipes,
      1,
    ),
  ).toMatchObject({
    changes: [
      { target: "cash", amount: -6000 },
      { target: "fitness", amount: -8 },
    ],
  });
  expect(resolveChoiceEvent(player, pipes, 1)).toMatchObject({
    changes: [{ target: "fitness", amount: 10 }],
  });
  for (const intellect of [399, 400]) {
    const result = resolveChoiceEvent(
      { ...player, stats: { ...player.stats, intellect } },
      proposal,
      1,
    );
    expect(result).toMatchObject({
      save: { chenxi: { lifeEffects: { doubleSalary: true } } },
      changes: intellect === 399 ? [] : [{ target: "intellect", amount: 15 }],
    });
  }
});

it("收集卡、神祇、還願、護心獅及影的事件維持原入口", () => {
  const lion: Save = {
    ...opening,
    deity: { id: "guard-lion", remainingTurns: 3 },
  };
  for (const [save, kind, sequence] of [
    [opening, "card", [0.2, 0, 0.575]],
    [opening, "deity", [0, 0, 0]],
    [lion, "offering", [0.2]],
    [lion, "protected", [0.8, 0.9, 0]],
  ] as const) {
    const result = drawEvent(save, draws(...sequence));
    expect(result.outcome.kind).toBe(kind);
    expect(result.choice).toBeUndefined();
  }
  const selected = drawLifeEvent(player, "player", draws(0, 0.4), true);
  expect(selected).toMatchObject({
    event: { no: 2 },
    choice: choiceEvents["chenxi-life-2"],
    save: player,
  });
  const protectedEvent = drawLifeEvent(
    { ...player, deity: lion.deity },
    "player",
    draws(0, 0.4),
    true,
  );
  expect(protectedEvent).toMatchObject({ event: { no: 2 }, protected: true });
  expect(protectedEvent.choice).toBeUndefined();
  const shadow = drawLifeEvent(player, "shadow", draws(0, 0.4), true);
  expect(shadow.event.no).toBe(2);
  expect(shadow.choice).toBeUndefined();
  expect(shadow.effects).toHaveLength(1);
});

it("法律系可先選候選事件，再結算所選內容，舊存檔不含待選狀態", () => {
  const legacy = {
    ...opening,
    stage: "university" as const,
    major: "law" as const,
  };
  const reloaded = importSave(exportSave(legacy));
  expect(reloaded).toEqual(legacy);
  const [first, second] = drawEventChoices(
    reloaded,
    draws(0.8, 0, 0.175, 0, 0),
  );
  expect(first).toMatchObject({
    save: reloaded,
    outcome: { pending: true },
    choice: choiceEvents["university-good-04"],
  });
  expect(second.outcome).not.toEqual(first.outcome);
  expect(
    resolveChoiceEvent(reloaded, first.choice!, 1)?.save.stats.morality,
  ).toBe(legacy.stats.morality + 16);
});
