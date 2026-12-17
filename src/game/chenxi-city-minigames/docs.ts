import {
  cityMinigameRules,
  fileCategories,
} from "../../data/chenxi-city-minigames";
import { integer, ramp, remaining, type RunClock } from "./core";

const rules = cityMinigameRules.docs;

export function docs(clock: RunClock) {
  const state = {
    ...clock,
    id: "docs" as const,
    category: 0,
    sprite: 5,
    deadline: 0,
    sorted: 0,
    serial: 0,
    feedback: "",
    feedbackUntil: 0,
  };
  newFile(state);
  return state;
}
export type Docs = ReturnType<typeof docs>;

export function folderCount(state: Docs) {
  return Math.min(
    fileCategories.length,
    rules.startFolders + Math.floor(state.elapsed / rules.folderStepMs),
  );
}

function newFile(state: Docs) {
  state.serial++;
  state.category = integer(state, 0, folderCount(state) - 1);
  state.sprite = integer(state, 5, 7);
  state.deadline = state.elapsed + ramp(state, rules.limitMs);
}

export function sortFile(state: Docs, category: number | null, serial: number) {
  if (serial !== state.serial || category === null) return;
  const correct = category === state.category;
  if (correct) {
    state.score += rules.points;
    state.sorted++;
  } else {
    state.score = Math.max(0, state.score - rules.errorPenalty);
    state.penaltyMs += rules.lostMs;
  }
  state.feedback = correct
    ? "分類正確 ＋2"
    : category < 0
      ? "逾時，剩餘時間 −2 秒"
      : "放錯，剩餘時間 −2 秒";
  state.feedbackUntil = state.elapsed + 650;
  if (remaining(state)) newFile(state);
}

export function docsTick(state: Docs) {
  if (state.elapsed >= state.deadline && remaining(state))
    sortFile(state, -1, state.serial);
}
