import {
  bobaChoices,
  cityMinigameRules,
} from "../../data/chenxi-city-minigames";
import { integer, type RunClock } from "./core";

const rules = cityMinigameRules.boba;
export function boba(clock: RunClock) {
  const state = {
    ...clock,
    id: "boba" as const,
    order: [] as number[],
    cups: 0,
    step: 0,
    orderedAt: 0,
    feedback: "",
    feedbackUntil: 0,
  };
  order(state);
  return state;
}
export type Boba = ReturnType<typeof boba>;

function order(state: Boba) {
  const steps = state.cups < rules.trainingOrders ? 2 : 3;
  state.order = bobaChoices
    .slice(0, steps)
    .map((choices) => integer(state, 0, choices.length - 1));
  state.orderedAt = state.elapsed;
  state.step = 0;
}

export function ingredient(state: Boba, group: number, choice: number) {
  if (group !== state.step || choice !== state.order[state.step]) {
    state.score = Math.max(0, state.score - rules.wrongPenalty);
    state.step = 0;
    state.feedback = "選錯了，這杯重做";
    state.feedbackUntil = state.elapsed + 900;
    return;
  }
  state.step++;
  if (state.step === state.order.length) {
    const fast = state.elapsed - state.orderedAt <= rules.fastMs;
    state.score += rules.points + (fast ? rules.fastBonus : 0);
    state.feedback = fast ? "快速出杯 ＋4" : "出杯 ＋3";
    state.feedbackUntil = state.elapsed + 900;
    state.cups++;
    order(state);
  }
}
