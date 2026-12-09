import { chenxiBoard } from "../../src/data/chenxi-board";
import { Battle, settleBattle } from "../../src/game/battle";
import { levelUpBeast } from "../../src/game/beast-growth";
import { directions, rollDice } from "../../src/game/board";
import { chenxiStep, enterChenxi } from "../../src/game/chenxi";
import { createSave } from "../../src/game/saves";

const sampleSize = 5000;
const seed = 20261208;
const city = enterChenxi(
  createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
);
function rng(initial: number) {
  let state = initial >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 2 ** 32;
  };
}
function quantile(values: number[], p: number) {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor(p * (sorted.length - 1))];
}
for (const levels of [0, 1, 2]) {
  const rolling = rng(seed);
  const encounters = rng(seed + 1);
  const finalLevels: number[] = [];
  const firstStage: number[] = [];
  let passes = 0;
  for (let run = 0; run < sampleSize; run++) {
    let save = city;
    let first = 0;
    for (let turn = 1; turn <= 60; turn++) {
      save = { ...save, turn: turn - 1 };
      let remaining = rollDice(2, rolling).reduce(
        (sum, value) => sum + value,
        0,
      );
      while (remaining) {
        const choices = directions(chenxiBoard, save);
        const nextTile =
          choices.length === 1
            ? choices[0]
            : choices[Math.floor(rolling() * choices.length)];
        const move = chenxiStep({ ...save, nextTile }, remaining);
        if (move.save.boardTile === chenxiBoard.start && save.chenxi.beast) {
          passes++;
          if (levels !== 1)
            move.save.chenxi.beast = levelUpBeast(
              save.chenxi.beast,
              levels,
            ).beast;
        }
        save = move.save;
        remaining = move.steps;
      }
      if (turn === 15) {
        save = {
          ...save,
          chenxi: {
            ...save.chenxi,
            beast: { species: "shuoxin", level: 1, xp: 0 },
          },
        };
      } else if (
        turn > 15 &&
        chenxiBoard.tiles[save.boardTile].kind === "battle"
      ) {
        const battle = new Battle(save, undefined, encounters);
        battle.outcome = "win";
        save = settleBattle(battle, encounters).save;
      }
      if (!first && (save.chenxi.beast?.level ?? 0) >= 10) first = turn;
    }
    finalLevels.push(save.chenxi.beast!.level);
    if (first) firstStage.push(first);
  }
  console.log(
    JSON.stringify({
      levels,
      sampleSize,
      seed,
      meanPasses: (passes / sampleSize).toFixed(2),
      finalLevelMedian: quantile(finalLevels, 0.5),
      finalLevelMiddleHalf: [0.25, 0.75].map((percentile) =>
        quantile(finalLevels, percentile),
      ),
      evolved: firstStage.length,
      firstEvolutionMedian: firstStage.length
        ? quantile(firstStage, 0.5)
        : null,
      firstEvolutionMiddleHalf: firstStage.length
        ? [0.25, 0.75].map((percentile) => quantile(firstStage, percentile))
        : null,
      reachedLv20: finalLevels.filter((level) => level >= 20).length,
    }),
  );
}
