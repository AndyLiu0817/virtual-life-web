import { cityMinigameRules } from "../../data/chenxi-city-minigames";
import {
  backgroundPoint,
  distance,
  integer,
  portrait,
  type Point,
  type RunClock,
} from "./core";

const rules = cityMinigameRules.taxi;
type Edge = readonly [number, number];
type Road = "traffic" | "construction";

const desktopRoads = {
  nodes: [
    [0.21, 0.24],
    [0.495, 0.245],
    [0.855, 0.25],
    [0.21, 0.52],
    [0.495, 0.52],
    [0.855, 0.525],
    [0.205, 0.78],
    [0.495, 0.785],
    [0.855, 0.79],
    [0.35, 0.24],
    [0.675, 0.247],
    [0.35, 0.52],
    [0.675, 0.524],
    [0.35, 0.78],
    [0.675, 0.787],
    [0.21, 0.13],
    [0.855, 0.89],
    [0.495, 0.13],
    [0.495, 0.89],
  ],
  edges: [
    [0, 9],
    [9, 1],
    [1, 10],
    [10, 2],
    [3, 11],
    [11, 4],
    [4, 12],
    [12, 5],
    [6, 13],
    [13, 7],
    [7, 14],
    [14, 8],
    [0, 3],
    [3, 6],
    [1, 4],
    [4, 7],
    [2, 5],
    [5, 8],
    [15, 0],
    [16, 8],
    [17, 1],
    [18, 7],
  ],
} as const;

const mobileRoads = {
  nodes: [
    [0.294, 0.134],
    [0.53, 0.14],
    [0.773, 0.14],
    [0.294, 0.309],
    [0.53, 0.309],
    [0.773, 0.305],
    [0.294, 0.53],
    [0.49, 0.53],
    [0.52, 0.56],
    [0.52, 0.71],
    [0.294, 0.705],
    [0.294, 0.866],
    [0.49, 0.866],
    [0.52, 0.84],
    [0.77, 0.867],
    [0.77, 0.715],
    [0.294, 0.42],
    [0.773, 0.424],
    [0.71, 0.697],
  ],
  edges: [
    [0, 1],
    [1, 2],
    [0, 3],
    [2, 5],
    [3, 4],
    [4, 5],
    [3, 16],
    [16, 6],
    [5, 17],
    [6, 7],
    [7, 8],
    [8, 9],
    [6, 10],
    [10, 11],
    [11, 12],
    [12, 13],
    [13, 9],
    [9, 10],
    [9, 18],
    [18, 15],
    [15, 14],
    [12, 14],
    [8, 17],
  ],
} as const;

export function edgeKey(a: number, b: number) {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

function reachablePaths(
  edges: readonly Edge[],
  start: number,
  blocked: ReadonlySet<string>,
) {
  const paths = [[start]];
  const visited = new Set([start]);
  for (const path of paths) {
    const head = path[path.length - 1];
    for (const [a, b] of edges) {
      const neighbor = a === head ? b : b === head ? a : -1;
      if (
        neighbor < 0 ||
        visited.has(neighbor) ||
        blocked.has(edgeKey(head, neighbor))
      )
        continue;
      visited.add(neighbor);
      paths.push([...path, neighbor]);
    }
  }
  return paths;
}

export function shortestPath(
  edges: readonly Edge[],
  start: number,
  goal: number,
  blocked = new Set<string>(),
) {
  return (
    reachablePaths(edges, start, blocked).find(
      (path) => path.at(-1) === goal,
    ) ?? []
  );
}

function possibleTrips(map: typeof mobileRoads | typeof desktopRoads) {
  const open = new Set<string>();
  return map.nodes.flatMap((_, start) =>
    reachablePaths(map.edges, start, open)
      .filter((path) => path.length > rules.minTrip)
      .sort((a, b) => a.at(-1)! - b.at(-1)!),
  );
}
const mobileTrips = possibleTrips(mobileRoads);
const desktopTrips = possibleTrips(desktopRoads);

function taxiMap(clock: RunClock) {
  const map = portrait(clock.viewport) ? mobileRoads : desktopRoads;
  const nodes = map.nodes.map(([x, y]) =>
    backgroundPoint({ x, y }, clock.viewport),
  );
  return { nodes, edges: [...map.edges] as Edge[] };
}

export function taxi(clock: RunClock) {
  const state = {
    ...clock,
    ...taxiMap(clock),
    id: "taxi" as const,
    start: 0,
    goal: 0,
    path: [] as number[],
    roads: {} as Record<string, Road>,
    shortest: 0,
    driving: false,
    segment: 0,
    segmentAt: 0,
    trips: 0,
    feedback: "",
    feedbackUntil: 0,
  };
  nextTrip(state);
  return state;
}
export type Taxi = ReturnType<typeof taxi>;

function nextTrip(state: Taxi, from?: number) {
  const trips = portrait(state.viewport) ? mobileTrips : desktopTrips;
  const routes =
    from === undefined ? trips : trips.filter((route) => route[0] === from);
  const path = routes[integer(state, 0, routes.length - 1)];
  state.start = path[0];
  state.goal = path[path.length - 1];
  state.shortest = path.length - 1;
  state.path = [state.start];
  state.roads = {};
  const safe = new Set(path.slice(1).map((node, i) => edgeKey(path[i], node)));
  const choices = state.edges
    .map(([a, b]) => edgeKey(a, b))
    .filter((key) => !safe.has(key));
  const traffic = integer(state, ...rules.trafficCount);
  const construction = integer(state, ...rules.constructionCount);
  for (let i = 0; i < traffic + construction; i++) {
    const [key] = choices.splice(integer(state, 0, choices.length - 1), 1);
    state.roads[key] = i < traffic ? "traffic" : "construction";
  }
}

export function findNode(state: Taxi, point: Point) {
  let closest = -1;
  let radius = 23;
  state.nodes.forEach((node, index) => {
    const gap = distance(point, node, state.viewport);
    if (gap <= radius) {
      closest = index;
      radius = gap;
    }
  });
  return closest;
}

export function taxiRoute(state: Taxi, node: number) {
  if (state.driving) return;
  const head = state.path[state.path.length - 1];
  if (state.path.length > 1 && state.path[state.path.length - 2] === node) {
    state.path.pop();
  } else if (
    !state.path.includes(node) &&
    state.edges.some(([a, b]) => edgeKey(a, b) === edgeKey(head, node))
  ) {
    state.path.push(node);
  }
}

export function taxiRelease(state: Taxi, canceled: boolean) {
  if (state.driving) return;
  if (!canceled && state.path[state.path.length - 1] === state.goal) {
    state.segmentAt = state.elapsed;
    state.segment = 0;
    state.driving = true;
  } else {
    state.path = [state.start];
  }
}

export function roadDuration(state: Taxi) {
  const road =
    state.roads[
      edgeKey(state.path[state.segment], state.path[state.segment + 1])
    ];
  return road === "traffic"
    ? rules.trafficMs
    : road === "construction"
      ? rules.constructionMs
      : rules.clearMs;
}

export function tripPoints(
  path: number[],
  shortest: number,
  roads: Taxi["roads"],
) {
  if (path.slice(1).some((node, index) => roads[edgeKey(path[index], node)]))
    return rules.blockedPoints;
  return path.length - 1 <= shortest + rules.bestExtraSteps
    ? rules.bestPoints
    : rules.clearPoints;
}

export function taxiTick(state: Taxi) {
  if (!state.driving || state.elapsed - state.segmentAt < roadDuration(state))
    return;
  state.segment++;
  state.segmentAt = state.elapsed;
  if (state.segment !== state.path.length - 1) return;
  const points = tripPoints(state.path, state.shortest, state.roads);
  state.score += points;
  state.trips++;
  state.feedback = `送達 ＋${points}`;
  state.feedbackUntil = state.elapsed + 900;
  state.driving = false;
  nextTrip(state, state.goal);
}
