export const battleCardTileChance = 0.5;

export const cardGrades = ["D", "C", "B", "A", "S", "SS", "SSS"] as const;
export type CardGrade = (typeof cardGrades)[number];

export const cardDrawWeights = {
  D: 36,
  C: 28,
  B: 17,
  A: 9,
  S: 6,
  SS: 3,
  SSS: 1,
};
export const startCardWeights = { D: 50, C: 35, B: 15 };
export const shopCardWeights = { D: 40, C: 30, B: 20, A: 10 };
export const mapCardPrices: Partial<Record<CardGrade, number>> = {
  D: 2000,
  C: 3000,
  B: 6000,
  A: 12000,
};

export const cardPrices: Partial<Record<CardGrade, number>> = {
  D: 1000,
  C: 1500,
  B: 3000,
  A: 6000,
};

export function gradedPool<T>(
  pool: readonly T[],
  gradeOf: (item: T) => CardGrade,
  weights: Partial<Record<CardGrade, number>>,
) {
  // Conditioning on available grades is equivalent to rerolling empty grades
  // and also terminates when the injected RNG always returns the same value.
  return cardGrades.flatMap((grade) => {
    const weight = weights[grade] ?? 0;
    const cards = weight ? pool.filter((item) => gradeOf(item) === grade) : [];
    return cards.length ? [{ grade, cards, weight }] : [];
  });
}

export function drawGraded<T>(
  pool: readonly T[],
  gradeOf: (item: T) => CardGrade,
  weights: Partial<Record<CardGrade, number>>,
  random: () => number,
): T | undefined {
  const levels = gradedPool(pool, gradeOf, weights);
  let roll =
    random() * levels.reduce((total, level) => total + level.weight, 0);
  for (const { cards, weight } of levels) {
    if (roll < weight) return cards[Math.floor(random() * cards.length)];
    roll -= weight;
  }
}
