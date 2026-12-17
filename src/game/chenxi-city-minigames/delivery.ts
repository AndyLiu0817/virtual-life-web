import { cityMinigameRules } from "../../data/chenxi-city-minigames";
import { clamp, integer, ramp, roll, tickMs, type RunClock } from "./core";

const rules = cityMinigameRules.delivery;
type Vehicle = { lane: number; sprite: number; y: number; car: boolean };

export function delivery(clock: RunClock) {
  return {
    ...clock,
    id: "delivery" as const,
    lane: rules.startLane as number,
    nextSpawn: rules.spawnMs[0] as number,
    stunUntil: 0,
    safeUntil: 0,
    streak: 0,
    objects: [] as Vehicle[],
  };
}
export type Delivery = ReturnType<typeof delivery>;
const speed = ({ car }: Vehicle) => (car ? rules.carSpeed : rules.mealSpeed);

export function changeLane(state: Delivery, direction: number) {
  if (state.elapsed >= state.stunUntil)
    state.lane = clamp(state.lane + direction, 0, rules.lanes - 1);
}

export function deliveryTick(state: Delivery) {
  if (state.elapsed >= state.nextSpawn) {
    state.nextSpawn += ramp(state, rules.spawnMs);
    const car = roll(state) < rules.carChance;
    // Reserve a lane around each crossing. Compare arrival times, since meals
    // and cars move at different speeds.
    const busy = new Set(
      state.objects
        .filter(
          (obj) =>
            obj.car &&
            Math.abs((obj.y / rules.carSpeed) * 1000) <= rules.dodgeMs,
        )
        .map((obj) => obj.lane),
    );
    const lanes = Array.from({ length: rules.lanes }, (_, lane) => lane).filter(
      (lane) =>
        !state.objects.some(
          (obj) =>
            obj.lane === lane &&
            obj.y <
              rules.gap +
                (Math.max(
                  0,
                  (car ? rules.carSpeed : rules.mealSpeed) - speed(obj),
                ) *
                  (1 - obj.y)) /
                  speed(obj),
        ) &&
        (!car || busy.size < rules.lanes - 1 || busy.has(lane)),
    );
    if (lanes.length) {
      const lane = lanes[integer(state, 0, lanes.length - 1)];
      state.objects.push({
        lane,
        sprite: car ? integer(state, 2, 4) : integer(state, 5, 8),
        y: 0,
        car,
      });
    }
  }
  state.objects = state.objects.filter((obj) => {
    const previous = obj.y;
    obj.y += (speed(obj) * tickMs) / 1000;
    if (
      obj.lane !== state.lane ||
      previous >= rules.playerY ||
      obj.y < rules.playerY
    )
      return obj.y <= 1;
    if (obj.car) {
      if (state.elapsed < state.safeUntil) return true;
      state.score = Math.max(0, state.score - rules.collisionPenalty);
      state.streak = 0;
      state.stunUntil = state.elapsed + rules.stunMs;
      state.safeUntil = state.stunUntil + rules.invincibleMs;
    } else {
      state.streak++;
      state.score += rules.mealPoints;
      if (state.streak % rules.streakMeals === 0)
        state.score += rules.streakPoints;
    }
    return false;
  });
}
