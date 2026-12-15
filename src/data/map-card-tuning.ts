import type { CardGrade } from "./card-grades";
import { chenxiStocks } from "./chenxi-stocks";

export const trapCosts = {
  D: [10, 2000],
  C: [10, 2000],
  B: [20, 5000],
  A: [20, 5000],
  S: [30, 10000],
  SS: [30, 10000],
  SSS: [30, 10000],
} satisfies Record<CardGrade, readonly [stat: number, cash: number]>;

export const mapCardTuning = {
  auditRate: 0.1,
  auditCap: 20000,
  poachFailure: 0.4,
  closureTurns: 3,
  lostSteps: 3,
  bearSwing: chenxiStocks.eventSwing,
  freezeImmunity: 1,
  rentMultiplier: 2,
  insuranceFraction: 0.5,
  logLimit: 5,
  bannerMs: 1200,
  shieldPeekMs: 1200,
  shieldImpactMs: 240,
  frozenFlakes: 8,
  frozenScale: 1.5,
  frozenAnchor: 398 / 512,
  shadow: {
    shieldAtTurnStart: true,
    wealthFloor: 0.5,
    trapChanceBehind: 0.6,
    trapChanceAhead: 0.25,
    trapCooldown: 1,
    auditCash: 30000,
    lostDistrictRange: 6,
    defenseThreshold: 10000,
    shopThreshold: 15000,
    shoeSteps: 3,
    minFixedSteps: 2,
    maxFixedSteps: 12,
  },
};
