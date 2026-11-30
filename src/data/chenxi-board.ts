import v3 from "../../docs/chenxi-v3/chenxi_v3_layout.json" with { type: "json" };
import type { BoardLayout, Cell, MapPoint, Orientation } from "./board-layout";
import type { BoardPresentation } from "./school-board";
import { juniorBrick, loopThrough } from "./school-road-layouts";
import type { chenxiTileLabels } from "./junior";

export const chenxiRoutes = [
  [...Array.from({ length: 48 }, (_, id) => id), 0],
  [v3.fork, ...v3.shortcut, v3.merge],
];

function layout(orientation: Orientation): BoardLayout {
  const portrait = orientation === "portrait";
  const { width, height, origin, mainVertices, shortcutCells, road } =
    v3[orientation];
  const { halfWidth, halfHeight } = juniorBrick(orientation, width);
  // v3 決定 5：直式等比縮小，保留左右共 16 px。
  const scale = portrait ? (width - 16) / (halfWidth * 13) : 1;
  const point = ([x, y]: number[]): MapPoint => [x, y];
  const cell = ([column, row]: number[]): Cell => [column, row];
  return {
    width,
    height,
    origin: point(origin),
    halfWidth: halfWidth * scale,
    halfHeight: halfHeight * scale,
    pawnHeight: portrait ? 76 : 90,
    cells: [...loopThrough(mainVertices.map(cell)), ...shortcutCells.map(cell)],
    road: {
      outlines: road.outlines.map((polygon) => polygon.map(point)),
      obstacles: [],
    },
  };
}

export const districts = [
  { name: "晨光西町", price: 20000, tiles: [1, 4, 7] },
  { name: "書香街", price: 24000, tiles: [11, 14, 17] },
  { name: "老港埕", price: 36000, tiles: [19, 22, 25] },
  { name: "星光夜市", price: 40000, tiles: [28, 31, 34] },
  { name: "天星商圈", price: 60000, tiles: [38, 41, 44] },
] as const;
export const districtTileIds: readonly number[] = districts.flatMap(
  ({ tiles }) => [...tiles],
);
export function districtAt(tile: number) {
  return districts.find(({ tiles }) =>
    (tiles as readonly number[]).includes(tile),
  );
}
export function districtLabel(tile: number) {
  const district = districtAt(tile)!;
  return (
    district.name +
    ["一", "二", "三"][(district.tiles as readonly number[]).indexOf(tile)]
  );
}
export const metroStations = { 9: "西町站", 37: "天星站" } as const;

export const chenxiBoard = {
  stage: "chenxi",
  label: "晨曦市",
  turns: 60,
  start: 0,
  tiles: v3.tiles.map(({ kind, next }) => ({
    kind: kind as keyof typeof chenxiTileLabels,
    next,
  })),
  maps: {
    landscape: new URL(
      "../../art/map_chenxi_noroad_landscape_final.jpg",
      import.meta.url,
    ).href,
    portrait: new URL(
      "../../art/map_chenxi_noroad_portrait_final.jpg",
      import.meta.url,
    ).href,
  },
  roadMaps: {
    landscape: new URL(
      "../../art/map_chenxi_landscape_final.jpg",
      import.meta.url,
    ).href,
    portrait: new URL(
      "../../art/map_chenxi_portrait_final.jpg",
      import.meta.url,
    ).href,
  },
  layouts: { landscape: layout("landscape"), portrait: layout("portrait") },
  scenery: { landscape: [], portrait: [] },
  pawnFolder: "university/",
  walkFolder: "university/walk/",
} satisfies BoardPresentation;
