import {
  bobaChoices,
  cityMinigameRules,
  fileCategories,
  photoPoses,
} from "../data/chenxi-city-minigames";
import {
  backgroundPoint,
  clamp,
  lerp,
  portrait,
  type Point,
  type Viewport,
} from "../game/chenxi-city-minigames/core";
import { folderCount } from "../game/chenxi-city-minigames/docs";
import {
  activePose,
  personPosition,
} from "../game/chenxi-city-minigames/photo";
import {
  prizes,
  ringPosition,
  ringPower,
} from "../game/chenxi-city-minigames/ringtoss";
import { roadDuration } from "../game/chenxi-city-minigames/taxi";
import { debrisPoint } from "../game/chenxi-city-minigames/window";
import type { CityRun } from "../game/chenxi-city-minigames";
import { spriteUrl } from "./city-minigame-art";

type Id = CityRun["id"];
export const fileHome = { x: 0.5, y: 0.6 };
function deliveryPosition(lane: number, y: number) {
  const spread = lerp(0.06, 0.27, y);
  return { x: 0.5 + (lane - 1) * spread, y: lerp(0.45, 0.91, y) };
}

export function folderPosition(index: number, viewport: Viewport): Point {
  if (portrait(viewport))
    return {
      x: 0.32 + (index % 2) * 0.36,
      y: 0.29 + Math.floor(index / 2) * 0.135,
    };
  return { x: 0.23 + index * 0.18, y: 0.38 };
}

export function xy({ x, y }: Point) {
  return `left:${x * 100}%;top:${y * 100}%`;
}

function img(id: Id, sprite: number) {
  return `<img src="${spriteUrl(id, sprite)}" alt="" draggable="false">`;
}

function token(
  id: Id,
  sprite: number,
  point: Point,
  type: string,
  extraStyle = "",
) {
  return `<span class="city-mg-token ${type}" style="${xy(point)};${extraStyle}">${img(id, sprite)}</span>`;
}

function note(text: string, className = "") {
  return `<p class="city-mg-note ${className}">${text}</p>`;
}

export function categoryMark(index: number) {
  const { name, shape, color } = fileCategories[index];
  return `<span class="city-mg-mark" style="--mark:${color}" aria-label="${name}">${shape}</span>`;
}

function polyline(points: Point[], className: string) {
  return `<polyline class="${className}" points="${points.map(({ x, y }) => `${x * 1000},${y * 1000}`).join(" ")}"/>`;
}

function svg(markup: string, className: string) {
  return `<svg class="${className}" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">${markup}</svg>`;
}

function ingredientSprite(group: number, choice: number) {
  return Math.min(7, 1 + group * 3 + choice);
}

export function controlMarkup(run: CityRun) {
  const button = (action: string, label: string, icon = "", extra = "") =>
    `<button type="button" data-city-action="${action}" ${extra}>${icon}${label}</button>`;
  switch (run.id) {
    case "delivery":
      return (
        button("left", "◀", "", 'aria-label="向左"') +
        button("right", "▶", "", 'aria-label="向右"')
      );
    case "stock":
      return (
        button("buy", "買", img(run.id, 1)) +
        button("sell", "賣", img(run.id, 2))
      );
    case "photo":
      return button(
        "shutter",
        '<span class="city-mg-visually-hidden">快門</span>',
        img(run.id, 6),
      );
    case "boba":
      return bobaChoices
        .map(
          (choices, group) =>
            `<div class="city-mg-ingredients" role="group" aria-label="${["茶底", "配料", "冰量"][group]}">${choices
              .map((choice, index) =>
                button(
                  `ingredient-${group}-${index}`,
                  choice,
                  group === 2 && index === 2
                    ? ""
                    : img(run.id, ingredientSprite(group, index)),
                ),
              )
              .join("")}</div>`,
        )
        .join("");
    case "docs":
      return fileCategories
        .map(({ name }, index) =>
          button(
            `sort-${index}`,
            categoryMark(index),
            img(run.id, index + 1),
            `class="city-mg-folder" aria-label="${name}資料夾" style="${xy(folderPosition(index, run.viewport))}"`,
          ),
        )
        .join("");
    case "ringtoss":
      return `<div class="city-mg-power"><label for="city-mg-power">力道</label><meter id="city-mg-power" min="0" max="1" value="0"></meter></div>${button("throw", "按住蓄力，放開出手")}`;
    default:
      return "";
  }
}

export function drawCityScene(run: CityRun, draggedFile: Point | null) {
  const id = run.id;
  switch (id) {
    case "delivery":
      return (
        token(id, 1, { x: 0.14, y: 0.73 }, "delivery-decor") +
        run.objects
          .map(({ lane, sprite, y }) =>
            token(
              id,
              sprite,
              deliveryPosition(lane, y),
              "delivery-object",
              `--scale:${0.55 + 0.55 * y}`,
            ),
          )
          .join("") +
        token(
          id,
          9,
          deliveryPosition(run.lane, cityMinigameRules.delivery.playerY),
          "delivery-player",
          run.elapsed < run.safeUntil ? "opacity:.65" : "",
        ) +
        (run.elapsed < run.stunUntil
          ? note("撞車！")
          : run.streak > 0
            ? note(`連續收餐 ${run.streak} 份`)
            : "")
      );
    case "stock": {
      const rules = cityMinigameRules.stock;
      const isPortrait = portrait(run.viewport);
      const left = isPortrait ? 0.14 : 0.128;
      const right = isPortrait ? 0.7 : 0.65;
      const top = isPortrait ? 0.195 : 0.16;
      const bottom = isPortrait ? 0.445 : 0.615;
      const points = run.prices.map((price, index) =>
        backgroundPoint(
          {
            x: lerp(
              left,
              right,
              1 - (run.prices.length - 1 - index) / (rules.historyLength - 1),
            ),
            y: lerp(
              bottom,
              top,
              (price - rules.minPrice) / (rules.maxPrice - rules.minPrice),
            ),
          },
          run.viewport,
        ),
      );
      const last = points[points.length - 1];
      const chart = svg(
        polyline(points, "stock-line") +
          `<circle cx="${last.x * 1000}" cy="${last.y * 1000}" r="4" fill="#ffd777"/>`,
        "city-mg-lines",
      );
      const status = note(
        `股價 ${run.price.toFixed(1)} ・ ${run.bought === null ? "未持股" : `買進價 ${run.bought.toFixed(1)}`}`,
        "stock-status",
      );
      const profit = run.lastTrade;
      return (
        chart +
        status +
        (profit !== null && run.elapsed - run.tradeAt < 1000
          ? note(
              `${img(id, profit >= 0 ? 3 : 4)}${profit > 0 ? img(id, 5) : ""}${profit >= 0 ? "+" : "−"}${Math.abs(profit).toFixed(1)}`,
              "stock-feedback",
            )
          : "")
      );
    }
    case "photo":
      return (
        `<div class="city-mg-viewfinder">${img(id, 5)}</div>` +
        note(
          `${img(id, run.target + 1)}拍下${photoPoses[run.target]}！`,
          "photo-target",
        ) +
        run.crowd
          .map((person) => {
            const posed = Boolean(activePose(person, run.elapsed));
            const point = {
              x: 0.15 + 0.7 * personPosition(person, run.elapsed),
              y: 0.64 + person.lane * 0.055,
            };
            return (
              token(
                id,
                person.pose + 1,
                point,
                `photo-person ${posed ? "photo-posing" : ""}`,
              ) +
              (posed
                ? `<span class="city-mg-token photo-pose-label" style="${xy({ ...point, y: point.y + 0.015 })}">擺姿勢</span>`
                : "")
            );
          })
          .join("") +
        (run.elapsed < run.feedbackUntil
          ? note(run.feedback, "city-mg-feedback")
          : "")
      );
    case "boba":
      return (
        note(
          `訂單　${run.order.map((choice, group) => bobaChoices[group][choice]).join(" ＋ ")}`,
          "boba-order",
        ) +
        token(id, 8, { x: 0.5, y: 0.575 }, "boba-cup") +
        run.order
          .slice(0, run.step)
          .map((choice, group) =>
            group === 2 && choice === 2
              ? ""
              : token(
                  id,
                  ingredientSprite(group, choice),
                  {
                    x: 0.5,
                    y: group === 0 ? 0.575 : group === 1 ? 0.608 : 0.547,
                  },
                  `boba-layer boba-layer-${group}`,
                ),
          )
          .join("") +
        note(
          run.elapsed < run.feedbackUntil
            ? run.feedback
            : `已出杯 ${run.cups} ・ ${["選茶底", "選配料", "選冰量"][run.step]}`,
          "boba-feedback",
        )
      );
    case "taxi": {
      const { nodes } = run;
      const start = nodes[run.driving ? run.path[run.segment] : run.start];
      const next = nodes[run.path[run.segment + 1]] ?? start;
      const progress = run.driving
        ? clamp((run.elapsed - run.segmentAt) / roadDuration(run))
        : 0;
      const car = {
        x: lerp(start.x, next.x, progress),
        y: lerp(start.y, next.y, progress),
      };
      const angle = run.driving
        ? Math.atan2(
            (next.y - start.y) * run.viewport.height,
            (next.x - start.x) * run.viewport.width,
          ) +
          Math.PI / 2
        : 0;
      const route = polyline(
        run.path.map((node) => nodes[node]),
        "taxi-route",
      );
      return (
        svg(route, "city-mg-lines") +
        Object.entries(run.roads)
          .map(([key, type]) => {
            const [a, b] = key.split(":").map(Number);
            return token(
              id,
              type === "traffic" ? 3 : 4,
              {
                x: (nodes[a].x + nodes[b].x) / 2,
                y: (nodes[a].y + nodes[b].y) / 2,
              },
              "taxi-obstacle",
            );
          })
          .join("") +
        token(id, 2, nodes[run.goal], "taxi-goal") +
        token(id, 1, car, "taxi-car", `--angle:${angle}rad`) +
        note(
          run.elapsed < run.feedbackUntil
            ? run.feedback
            : `已送達 ${run.trips} 位`,
          "taxi-status",
        )
      );
    }
    case "window":
      return (
        run.dirt
          .map((dirt) =>
            token(
              id,
              dirt.sprite,
              dirt,
              "window-dirt",
              `opacity:${1 - dirt.rubbed / cityMinigameRules.window.cleanPx}`,
            ),
          )
          .join("") +
        run.debris
          .map((item) =>
            run.elapsed < item.at
              ? `<span class="city-mg-token window-warning" style="${xy({ x: item.x, y: 0.13 })}">！</span>`
              : token(
                  id,
                  item.sprite,
                  debrisPoint(item, run.elapsed),
                  "window-debris",
                ),
          )
          .join("") +
        (run.elapsed < run.safeUntil
          ? note("小心掉落物！", "city-mg-feedback")
          : "")
      );
    case "docs":
      return (
        `<span class="city-mg-token docs-file" style="${xy(draggedFile ?? fileHome)}">${img(id, run.sprite)}${categoryMark(run.category)}</span>` +
        note(
          `這張文件　${Math.max(0, (run.deadline - run.elapsed) / 1000).toFixed(1)} 秒 ・ 已分類 ${run.sorted} 張`,
          "docs-status",
        ) +
        (run.elapsed < run.feedbackUntil
          ? note(run.feedback, "city-mg-feedback")
          : "")
      );
    case "ringtoss":
      return (
        [...prizes(run.viewport)]
          .reverse()
          .map(
            (prize) =>
              `<span class="city-mg-token ring-prize" data-row="${prize.row}" aria-label="${prize.name} ${cityMinigameRules.ringtoss.rowPoints[prize.row]} 分" style="${xy(prize)}">${img(id, prize.sprite)}<span>${cityMinigameRules.ringtoss.rowPoints[prize.row]}</span></span>`,
          )
          .join("") +
        run.rings
          .map((ring) =>
            token(
              id,
              ring.sprite,
              ringPosition(ring, run.elapsed),
              "ring-flight",
            ),
          )
          .join("") +
        (run.pressedAt !== null
          ? token(
              id,
              1 + (run.thrown % 3),
              { x: run.aim, y: 0.9 },
              "ring-flight",
            )
          : "") +
        (run.elapsed < run.feedbackUntil
          ? note(run.feedback, "ring-feedback")
          : "")
      );
  }
}

export function updateCityControls(run: CityRun, controls: HTMLElement) {
  if (run.id === "stock") {
    for (const button of controls.querySelectorAll("button")) {
      // Keep keyboard focus when a trade flips which action is available.
      button.setAttribute(
        "aria-disabled",
        String((run.bought === null) !== (button.dataset.cityAction === "buy")),
      );
    }
  }
  if (run.id === "boba") {
    controls
      .querySelectorAll<HTMLElement>(".city-mg-ingredients")
      .forEach((group, index) => {
        group.hidden = index === 2 && run.order.length === 2;
        group.toggleAttribute("data-current", index === run.step);
      });
  }
  if (run.id === "docs") {
    controls.querySelectorAll("button").forEach((button, index) => {
      button.hidden = index >= folderCount(run);
    });
  }
  if (run.id === "ringtoss")
    controls.querySelector("meter")!.value = ringPower(run);
}
