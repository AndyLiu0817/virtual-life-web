import { commuteRewards } from "../data/chenxi-story";
import {
  cityMinigameNames,
  cityMinigameRules,
  type NewCityMinigameId,
} from "../data/chenxi-city-minigames";
import type { Tier } from "../game/chenxi-commute";
import {
  advanceCityRun,
  applyCityInput,
  startCityRun,
  type CityInput,
} from "../game/chenxi-city-minigames";
import {
  distance,
  lerp,
  remaining,
  tierOf,
  type Point,
} from "../game/chenxi-city-minigames/core";
import { folderCount } from "../game/chenxi-city-minigames/docs";
import { findNode } from "../game/chenxi-city-minigames/taxi";
import { cityGameBackground } from "./city-minigame-art";
import {
  controlMarkup,
  drawCityScene,
  fileHome,
  folderPosition,
  updateCityControls,
} from "./city-minigame-scene";
import "./city-minigame-view.css";
import { minigamePlusMarkup, readMinigameStake } from "../chenxi-plus-view";
import type { Save } from "../game/saves";
import "./city-minigame-plus.css";

type PlusControls = {
  save: Save;
  begin: (stake: boolean) => void;
};

type Result = { tier: Tier; score: number | null };

export async function playCityMinigame(
  app: HTMLElement,
  id: NewCityMinigameId,
  settle: (result: Result) => string[],
  random = Math.random,
  plus?: PlusControls,
) {
  const title = cityMinigameNames[id];
  const rules = cityMinigameRules[id];
  const dialog = document.createElement("dialog");
  dialog.className = "city-minigame";
  dialog.dataset.cityGame = id;
  dialog.setAttribute("aria-labelledby", "city-mg-title");
  dialog.oncancel = (event) => event.preventDefault();
  dialog.innerHTML =
    cityGameBackground(id) +
    `<div class="city-mg-content">
    <section class="city-mg-panel">
      <h2 id="city-mg-title">${title}</h2>
      <p>${rules.guide}</p><p>${rules.controls}</p>
      ${plus ? minigamePlusMarkup(plus.save) : ""}
      <div class="city-mg-actions">
        <button type="button" value="start">開始</button>
        <button type="button" value="skip">跳過（直接拿 B 級獎勵）</button>
      </div>
    </section>
  </div>`;
  app.append(dialog);
  const content = dialog.querySelector<HTMLElement>(".city-mg-content")!;
  try {
    dialog.showModal();
    const choice = await new Promise<string>((resolve) => {
      for (const button of content.querySelectorAll("button"))
        button.onclick = () => resolve(button.value);
    });
    plus?.begin(readMinigameStake(dialog));
    const score =
      choice === "start"
        ? await play(dialog, content, id, Math.floor(random() * 2 ** 32))
        : null;
    const result = {
      score,
      tier: score === null ? commuteRewards.skip : tierOf(score, rules.tiers),
    };
    const rewards = settle(result);
    content.innerHTML = `<section class="city-mg-panel">
      <h2 id="city-mg-title" tabindex="-1">${title}・結算</h2>
      <p class="city-mg-tier">${result.tier} 級</p>
      <p>${score === null ? "已跳過" : `${score} 分`}</p>
      <ul></ul>
      <button type="button">確定</button>
    </section>`;
    const list = content.querySelector("ul")!;
    for (const reward of rewards) {
      const item = document.createElement("li");
      item.textContent = reward;
      list.append(item);
    }
    content.querySelector("h2")!.focus();
    await new Promise<void>((resolve) => {
      content.querySelector("button")!.onclick = () => resolve();
    });
  } finally {
    dialog.close();
    dialog.remove();
  }
}

function play(
  dialog: HTMLDialogElement,
  content: HTMLElement,
  id: NewCityMinigameId,
  seed: number,
) {
  content.innerHTML = `<header class="city-mg-hud">
    <h2 id="city-mg-title" tabindex="-1">${cityMinigameNames[id]}</h2>
    <p class="city-mg-meter"></p>
  </header>
  <div class="city-mg-field"></div><div class="city-mg-controls"></div>`;
  const field = content.querySelector<HTMLElement>(".city-mg-field")!;
  const controls = content.querySelector<HTMLElement>(".city-mg-controls")!;
  const meter = content.querySelector<HTMLElement>(".city-mg-meter")!;
  const { width, height } = field.getBoundingClientRect();
  const viewport = { width, height };
  let run = startCityRun(id, seed, viewport);
  let previousTime = performance.now();
  let pointer: {
    id: number;
    start: Point;
    last: Point;
    serial: number;
  } | null = null;
  let draggedFile: Point | null = null;
  let previousMarkup = "";
  const events = new AbortController();
  const options = { signal: events.signal };
  controls.innerHTML = controlMarkup(run);
  content.querySelector("h2")!.focus();

  function render() {
    const time = Math.ceil(remaining(run) / 1000);
    const label = `${time} 秒 ・ ${run.score} 分`;
    if (meter.textContent !== label) meter.textContent = label;
    const markup = drawCityScene(run, draggedFile);
    if (markup !== previousMarkup) {
      field.innerHTML = markup;
      previousMarkup = markup;
    }
    updateCityControls(run, controls);
  }

  function sync(now = performance.now()) {
    run = advanceCityRun(run, now - previousTime);
    previousTime = now;
    if (run.id === "docs" && pointer && run.serial !== pointer.serial)
      draggedFile = null;
  }

  function input(value: CityInput) {
    sync();
    run = applyCityInput(run, value);
    render();
  }

  controls.addEventListener(
    "click",
    (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
        "[data-city-action]",
      );
      if (!button || button.getAttribute("aria-disabled") === "true") return;
      const action = button.dataset.cityAction!;
      if (action === "left" || action === "right")
        input({ kind: "lane", direction: action === "left" ? -1 : 1 });
      if (action === "buy" || action === "sell")
        input({ kind: "trade", side: action });
      if (action === "shutter") input({ kind: "shutter" });
      if (action.startsWith("ingredient-")) {
        const [, group, choice] = action.split("-");
        input({
          kind: "ingredient",
          group: Number(group),
          choice: Number(choice),
        });
      }
      if (action.startsWith("sort-") && run.id === "docs")
        input({
          kind: "sort",
          folder: Number(action.slice(5)),
          serial: run.serial,
        });
    },
    options,
  );

  function point(event: PointerEvent): Point {
    const rect = field.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
  }

  function docPosition(gesture: NonNullable<typeof pointer>, at: Point) {
    return {
      x: fileHome.x + at.x - gesture.start.x,
      y: fileHome.y + at.y - gesture.start.y,
    };
  }

  function followTaxi(from: Point, to: Point) {
    if (run.id !== "taxi") return;
    const map = run;
    const steps = Math.max(1, Math.ceil(distance(from, to, viewport) / 12));
    for (let i = 1; i <= steps; i++) {
      const x = lerp(from.x, to.x, i / steps);
      const y = lerp(from.y, to.y, i / steps);
      const node = findNode(map, { x, y });
      if (node !== -1) run = applyCityInput(run, { kind: "route", node });
    }
  }

  content.addEventListener(
    "pointerdown",
    (event) => {
      if (pointer || event.button !== 0 || !remaining(run)) return;
      const button = (event.target as HTMLElement).closest("button");
      if (button && button.dataset.cityAction !== "throw") return;
      const at = point(event);
      sync();
      if (run.id === "docs" && distance(at, fileHome, viewport) > 43) return;
      if (run.id === "taxi" && (run.driving || findNode(run, at) !== run.start))
        return;
      if (run.id === "ringtoss" && at.y < 0.5) return;
      if (!["docs", "taxi", "window", "ringtoss", "delivery"].includes(run.id))
        return;
      pointer = {
        id: event.pointerId,
        start: at,
        last: at,
        serial: run.id === "docs" ? run.serial : 0,
      };
      content.setPointerCapture(event.pointerId);
      if (run.id === "window") input({ kind: "wipe", point: at });
      if (run.id === "ringtoss") input({ kind: "charge", aim: at.x });
    },
    options,
  );

  content.addEventListener(
    "pointermove",
    (event) => {
      if (!pointer || event.pointerId !== pointer.id) return;
      const at = point(event);
      sync();
      if (run.id === "taxi") followTaxi(pointer.last, at);
      if (run.id === "window")
        run = applyCityInput(run, { kind: "wipe", point: at });
      if (run.id === "docs" && run.serial === pointer.serial)
        draggedFile = docPosition(pointer, at);
      pointer.last = at;
      render();
    },
    options,
  );

  function release(event: PointerEvent, canceled: boolean) {
    if (!pointer || event.pointerId !== pointer.id) return;
    const gesture = pointer;
    pointer = null;
    const at = point(event);
    sync();
    if (run.id === "delivery" && !canceled) {
      const delta = (at.x - gesture.start.x) * viewport.width;
      const right = Math.abs(delta) >= 24 ? delta > 0 : at.x >= 0.5;
      input({ kind: "lane", direction: right ? 1 : -1 });
    }
    if (run.id === "taxi") {
      if (!canceled) followTaxi(gesture.last, at);
      input({ kind: "depart", canceled });
    }
    if (run.id === "window") {
      if (!canceled) run = applyCityInput(run, { kind: "wipe", point: at });
      input({ kind: "wipe", point: null });
    }
    if (run.id === "ringtoss") input({ kind: "throw", canceled });
    if (run.id === "docs") {
      const center = docPosition(gesture, at);
      const folder = Array.from(
        { length: folderCount(run) },
        (_, index) => index,
      ).find((index) => {
        const position = folderPosition(index, viewport);
        return (
          Math.abs(position.x - center.x) * viewport.width <= 46 &&
          Math.abs(position.y - center.y) * viewport.height <= 34
        );
      });
      draggedFile = null;
      input({
        kind: "sort",
        folder: canceled ? null : (folder ?? null),
        serial: gesture.serial,
      });
    }
  }

  content.addEventListener(
    "pointerup",
    (event) => release(event, false),
    options,
  );
  content.addEventListener(
    "pointercancel",
    (event) => release(event, true),
    options,
  );
  content.addEventListener(
    "lostpointercapture",
    (event) => release(event, true),
    options,
  );

  function isActionKey(event: KeyboardEvent) {
    return event.key === " " || event.key === "Enter";
  }
  dialog.addEventListener(
    "keydown",
    (event) => {
      if (event.repeat) return;
      const key = event.key.toLowerCase();
      if (
        run.id === "delivery" &&
        ["arrowleft", "arrowright", "a", "d"].includes(key)
      ) {
        event.preventDefault();
        input({
          kind: "lane",
          direction: key === "arrowleft" || key === "a" ? -1 : 1,
        });
      }
      if (!isActionKey(event)) return;
      if (run.id === "ringtoss") {
        event.preventDefault();
        input({ kind: "charge", aim: 0.5 });
      } else if (!(event.target instanceof HTMLButtonElement)) {
        if (run.id === "photo") {
          event.preventDefault();
          input({ kind: "shutter" });
        }
        if (run.id === "stock") {
          event.preventDefault();
          input({ kind: "trade", side: run.bought === null ? "buy" : "sell" });
        }
      }
    },
    options,
  );
  dialog.addEventListener(
    "keyup",
    (event) => {
      if (run.id !== "ringtoss" || !isActionKey(event) || pointer) return;
      event.preventDefault();
      input({ kind: "throw", canceled: false });
    },
    options,
  );

  render();
  return new Promise<number>((resolve) => {
    const frame = () => {
      sync();
      if (!remaining(run)) {
        events.abort();
        resolve(run.score);
        return;
      }
      render();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
