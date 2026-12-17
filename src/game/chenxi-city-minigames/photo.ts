import {
  cityMinigameRules,
  photoPoses,
} from "../../data/chenxi-city-minigames";
import { clamp, integer, ramp, roll, tickMs, type RunClock } from "./core";

const rules = cityMinigameRules.photo;
type Pose = { start: number; end: number };
type Person = {
  pose: number;
  start: number;
  duration: number;
  windows: Pose[];
  reverse: boolean;
  lane: number;
};
export function photo(clock: RunClock) {
  const state = {
    ...clock,
    id: "photo" as const,
    target: 0,
    crowd: [] as Person[],
    nextCheck: rules.checkMs as number,
    force: false,
    nextSpawn: 0,
    feedback: "",
    feedbackUntil: 0,
    since: 0,
  };
  state.target = integer(state, 0, photoPoses.length - 1);
  populate(state);
  return state;
}
export type Photo = ReturnType<typeof photo>;

function populate(state: Photo) {
  const [min, max] =
    state.elapsed < rules.changeMs ? rules.initialCrowd : rules.lateCrowd;
  const wanted = integer(state, min, max);
  if (state.crowd.length >= wanted || state.elapsed < state.nextSpawn) return;
  const duration = ramp(state, rules.walkMs);
  const hold = ramp(state, rules.poseMs);
  const windows: Pose[] = [];
  const first = state.elapsed + integer(state, 450, 850);
  windows.push({ start: first, end: first + hold });
  if (roll(state) < 0.5) {
    const second = state.elapsed + duration * 0.68;
    windows.push({ start: second, end: second + hold });
  }
  const lane = [0, 1, 2].find(
    (lane) => !state.crowd.some((person) => person.lane === lane),
  )!;
  state.crowd.push({
    pose: state.force ? state.target : integer(state, 0, photoPoses.length - 1),
    start: state.elapsed,
    duration,
    windows,
    lane,
    reverse: roll(state) < 0.5,
  });
  state.force = false;
  state.nextSpawn = state.elapsed + 550;
}

export function activePose(person: Person, time: number) {
  return person.windows.find(({ start, end }) => start <= time && time < end);
}

export function personPosition(person: Person, now: number) {
  const paused = person.windows.reduce(
    (ms, { start, end }) => ms + clamp(now - start, 0, end - start),
    0,
  );
  const totalPause = person.windows.reduce(
    (ms, { start, end }) => ms + end - start,
    0,
  );
  const progress = clamp(
    (now - person.start - paused) / (person.duration - totalPause),
  );
  return person.reverse ? 1 - progress : progress;
}

function nextTarget(state: Photo, feedback: string) {
  state.target =
    (state.target + integer(state, 1, photoPoses.length - 1)) %
    photoPoses.length;
  state.since = state.elapsed;
  state.feedback = feedback;
  state.feedbackUntil = state.elapsed + 800;
  state.force = !state.crowd.some(
    (person) =>
      person.pose === state.target &&
      person.windows.some(({ start }) => start > state.elapsed),
  );
}

export function photoTick(state: Photo) {
  const missed = state.crowd.some(
    (person) =>
      person.pose === state.target &&
      person.windows.some(
        ({ start, end }) =>
          start >= state.since &&
          end > state.elapsed - tickMs &&
          end <= state.elapsed,
      ),
  );
  if (missed) nextTarget(state, "錯過");
  state.crowd = state.crowd.filter(
    (person) => person.start + person.duration > state.elapsed,
  );
  if (state.elapsed >= state.nextCheck) {
    state.nextCheck += rules.checkMs;
    if (
      !state.crowd.some(
        (person) =>
          person.pose === state.target &&
          person.windows.some(
            ({ start, end }) =>
              end > state.elapsed && start <= state.elapsed + rules.lookaheadMs,
          ),
      )
    )
      state.force = true;
  }
  populate(state);
}

export function shutter(state: Photo) {
  const poses = state.crowd.flatMap((person) => {
    const pose = activePose(person, state.elapsed);
    return person.pose === state.target && pose && pose.start >= state.since
      ? [pose]
      : [];
  });
  if (!poses.length) {
    state.score = Math.max(0, state.score - rules.wrongPenalty);
    state.feedback = "拍錯了";
    state.feedbackUntil = state.elapsed + 800;
    return;
  }
  const perfect = poses.some(({ start, end }) => {
    const fraction = (state.elapsed - start) / (end - start);
    return fraction >= 0.25 && fraction <= 0.75;
  });
  state.score += perfect ? rules.perfectPoints : rules.successPoints;
  nextTarget(state, perfect ? "完美 ＋3" : "成功 ＋2");
}
