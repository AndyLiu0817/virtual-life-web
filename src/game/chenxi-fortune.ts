import { careerTuning } from "../data/career-tuning";
import { fortuneStories } from "../data/chenxi-fortune";
import { BLOOD_TYPES, zodiacFor, type Stat } from "./opening";
import { changeValue, pick, randomInt } from "./deities";
import type { Save } from "./saves";

export function fortuneGoodChance(save: Save) {
  const [, , zodiacMain] = zodiacFor(save.birthday);
  const [bloodMain] = BLOOD_TYPES[save.bloodType];
  let chance = careerTuning.fortuneBaseGood;
  if (save.stats[zodiacMain] >= careerTuning.fortuneStatFloor)
    chance += careerTuning.fortuneZodiacBonus;
  if (save.stats[bloodMain] >= careerTuning.fortuneStatFloor)
    chance += careerTuning.fortuneBloodBonus;
  return Math.min(0.85, chance);
}

export function drawFortune(save: Save, random = Math.random) {
  const good = random() < fortuneGoodChance(save);
  const story = pick([...fortuneStories[good ? "good" : "bad"]], random);
  const cashSwing = random() < 0.5;
  const [, , zodiacMain, zodiacSide] = zodiacFor(save.birthday);
  const [bloodMain] = BLOOD_TYPES[save.bloodType];
  const stat: Stat =
    random() < 0.5 ? zodiacMain : random() < 0.5 ? bloodMain : zodiacSide;
  if (cashSwing) {
    const [min, max] = good
      ? careerTuning.fortuneGoodCash
      : careerTuning.fortuneBadCash;
    const amount = randomInt(min, max, random);
    const changed = changeValue(save, "cash", good ? amount : -amount);
    return {
      save: changed.save,
      good,
      story,
      change: changed.change,
      cashLoss: good ? undefined : amount,
    };
  }
  const [min, max] = good
    ? careerTuning.fortuneGoodStat
    : careerTuning.fortuneBadStat;
  const amount = randomInt(min, max, random);
  const changed = changeValue(save, stat, good ? amount : -amount);
  return { save: changed.save, good, story, change: changed.change };
}
