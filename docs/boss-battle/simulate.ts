import { bossCardRestrictions, bossTuning } from "../../src/data/boss-tuning";
import { districtTileIds } from "../../src/data/chenxi-board";
import { dealHand, evaluateSelection } from "../../src/game/battle-hand";
import {
  BossBattle,
  hashBossSeed,
  seededBossRandom,
} from "../../src/game/boss-battle";
import { enterChenxi } from "../../src/game/chenxi";
import { createSave } from "../../src/game/saves";
import type { BeastId } from "../../src/data/beasts";

const city = enterChenxi(
  createSave({
    name: "晨曦旅人",
    gender: "boy",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
);
const species = [
  "shuoxin",
  "mingzhu",
  "qinglv",
  "nixin",
  "boleng",
  "dieyin",
  "shanleng",
  "qingmang",
  "zhiyuan",
  "yuanxin",
] satisfies BeastId[];

function choose(hand: ReturnType<typeof dealHand>) {
  let chain: number[] | undefined;
  for (let a = 0; a < hand.length; a++) {
    for (let b = a + 1; b < hand.length; b++) {
      if (
        !chain &&
        evaluateSelection(hand, [a, b], bossCardRestrictions).kind === "chain"
      )
        chain = [a, b];
      for (let c = b + 1; c < hand.length; c++)
        if (
          evaluateSelection(hand, [a, b, c], bossCardRestrictions).kind ===
          "special"
        )
          return [a, b, c];
    }
  }
  return chain ?? [];
}

function fixedCases() {
  const result: {
    level: number;
    bond: number;
    weak: number;
    cards: boolean;
  }[] = [];
  for (const level of [6, 8, 10, 12])
    for (const bond of [0, 15, 25])
      for (const weak of [0, 1, 3])
        for (const cards of [true, false])
          result.push({ level, bond, weak, cards });
  return result;
}

function run(
  { level, bond, weak, cards }: ReturnType<typeof fixedCases>[number],
  count: number,
) {
  let wins = 0;
  let rounds = 0;
  let played = 0;
  let specials = 0;
  const seed = hashBossSeed(`chenxi-v1:${level}:${bond}:${weak}`);
  const districts = Object.fromEntries(
    districtTileIds
      .slice(0, bond / 5)
      .map((id) => [id, { owner: "player", level: 1 as const, invested: 0 }]),
  );
  for (let trial = 0; trial < count; trial++) {
    const random = seededBossRandom(hashBossSeed(`${seed}:${trial}`));
    const beast = { species: species[trial % species.length], level, xp: 0 };
    const save = {
      ...city,
      chenxi: { ...city.chenxi, beast, districts, weaknesses: weak },
    };
    const battle = new BossBattle(
      save,
      random,
      hashBossSeed(`deal:${seed}:${trial}`),
    );
    while (!battle.outcome) {
      const selection = cards ? choose(battle.hand) : [];
      if (selection.length) played++;
      if (selection.length === 3) specials++;
      battle.submitCards(selection);
      if (battle.state.pending)
        battle.act(battle.state.cooldown ? "basic" : "skill");
      rounds++;
    }
    wins += Number(battle.outcome === "win");
  }
  return [
    level,
    bond,
    weak,
    cards ? "組合" : "不出牌",
    count,
    `${((100 * wins) / count).toFixed(1)}%`,
    (rounds / count).toFixed(2),
    (played / count).toFixed(2),
    (specials / count).toFixed(2),
  ].join(" | ");
}

const count = 5000;
const cases = fixedCases();
console.log(
  `血量倍率 ${bossTuning.hpScale}／攻擊倍率 ${bossTuning.attackScale}\n`,
);
console.log(
  "等級 | 羈絆 % | 弱點 | 策略 | 局數 | 勝率 | 平均回合 | 平均出牌 | 平均必殺",
);
console.log("--- | --- | --- | --- | --- | --- | --- | --- | ---");
for (const [index, setup] of cases.entries())
  console.log(
    run(
      setup,
      Math.floor(count / cases.length) + Number(index < count % cases.length),
    ),
  );
console.log("\n難度目標（每組 5,000 局，羈絆 +10%、弱點 1）\n");
console.log(
  "等級 | 羈絆 % | 弱點 | 策略 | 局數 | 勝率 | 平均回合 | 平均出牌 | 平均必殺",
);
console.log("--- | --- | --- | --- | --- | --- | --- | --- | ---");
for (const level of [4, 8, 12])
  for (const cards of [true, false])
    console.log(run({ level, bond: 10, weak: 1, cards }, count));
