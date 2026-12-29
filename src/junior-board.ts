import { updateCollection } from "./collection-view";
import { majorTuning, universityYears } from "./data/majors";
import { universityYear, yearlySkillAvailable } from "./game/majors";
import { resetShopVisit } from "./game/shop";
import { bindShieldPeek, insureCashEvent } from "./chenxi-tiles/map-card-turn";
import {
  createMapStatusFx,
  createRivalShieldEdge,
} from "./chenxi-tiles/map-status";
import { chenxiMainline } from "./data/chenxi-mainline";
import { openAudioDialog, playEffect } from "./audio";
import { openAudioSettings } from "./audio-settings";
import { collectStory } from "./game/main-story";
import { rememberStory, showStoryFragment } from "./story-view";
import { activityPrompt, promptForClub, promptForShop } from "./activity-view";
import { playContest } from "./contest-view";
import {
  clubChoice,
  drawClubEvent,
  settleClubEvent,
  visitClub,
  juniorClub,
  juniorClubChoices,
  playJuniorClubChoice,
  clubIds,
  clubs,
  isClubId,
} from "./game/clubs";
import { nextMatch } from "./game/contests";
import type {
  BoardPresentation,
  BoardStage,
  SchoolBoard,
} from "./data/school-board";
import { chenxiBoard } from "./data/chenxi-board";
import { bindChenxiTurns } from "./chenxi-view";
import { scheduleChenxiIdlePreload } from "./chenxi-idle-preload";
import { playLoveTile } from "./love-view";
import { chenxiTileLabels, tileLabels } from "./data/junior";
import routeArrow from "../art/route-arrow.webp";
import { boardCamera } from "./board-camera";
import { playDiceFlight } from "./board-dice-flight";
import { boardView } from "./board-view";
import { boardHud, boardHudMarkup } from "./board-hud";
import type { Orientation } from "./data/board-layout";
import {
  beforeRoll,
  diceCount,
  directions,
  finishTurn,
  rollDice,
  stageFinished,
  walkStep,
  turnaroundBonus,
  turnaroundNotice,
} from "./game/board";
import {
  activeDeity,
  deities,
  deityTurnEffect,
  payOffering,
  randomFork,
  stepChoices,
  walkingSteps,
} from "./game/deities";
import {
  bindStoryArtFallback,
  changeText,
  eventPresentation,
  sceneArt,
  storyPresentation,
} from "./event-view";
import { promptForEventChoice } from "./choice-event-view";
import { drawEventChoices, resolveChoiceEvent } from "./game/events";
import { showAssessment } from "./exam-view";
import {
  juniorQuizReward,
  quizReward,
  scoreAttempt,
  startAssessment,
} from "./game/questions";
import { playMinigame } from "./minigame-view";
import { tutorialDefaults, type Save } from "./game/saves";
import { schoolHints } from "./tutorial-view";
import "./junior-board.css";
import "./event-view.css";

const walkStepMs = 550;
interface BoardNavigation {
  showStarterCards?: boolean;
  autoSave: (save: Save) => void;
  manualSave: (save: Save) => void;
  exportSave: (save: Save) => void;
  home: () => void;
  gallery: (save: Save) => Promise<boolean>;
  collection: (save: Save) => Promise<void>;
}

export function showStageBoard(
  app: HTMLElement,
  initial: Save,
  board: SchoolBoard,
  message: string,
  actions: BoardNavigation & { complete: (save: Save) => void },
) {
  showBoard(app, initial, board, message, actions, actions.complete);
}

export function showChenxiBoard(
  app: HTMLElement,
  save: Save,
  message: string,
  actions: BoardNavigation,
) {
  showBoard(app, save, chenxiBoard, message, actions);
}

function showBoard(
  app: HTMLElement,
  initial: Save,
  board: BoardPresentation,
  message: string,
  actions: BoardNavigation,
  complete?: (save: Save) => void,
) {
  let save = initial;
  let saved = initial;
  const debugMode = new URLSearchParams(location.search).get("debug");
  const debugLove =
    import.meta.env.DEV && debugMode === "love" && board.stage === "university";
  const city = board.stage === "chenxi";
  const debugChenxi = city && debugMode === "chenxi";
  const showRoadArt = debugMode === "road" && !!board.roadMaps;
  const debug = debugMode === "path" || showRoadArt;
  const maps = showRoadArt ? board.roadMaps! : board.maps;
  const { portrait, landscape } = maps;
  app.innerHTML = `<main class="stage junior" data-board-stage="${board.stage}">
    <div class="board-map" role="group" aria-label="${board.label}">
      <div class="board-world"><picture><source media="(orientation: portrait)" srcset="${portrait}"><img src="${landscape}" alt=""></picture>
      <svg class="board-track" preserveAspectRatio="none"></svg>
      <svg class="route-filter" aria-hidden="true" width="0" height="0">
        <filter id="route-arrow-outline" x="-25%" y="-35%" width="150%" height="170%" color-interpolation-filters="sRGB">
          <feMorphology in="SourceAlpha" operator="dilate" radius="2" result="stroke"/>
          <feFlood flood-color="white"/>
          <feComposite in2="stroke" operator="in" result="white-outline"/>
          <feMerge><feMergeNode in="white-outline"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </svg>
      <div class="board-routes" role="group" hidden></div></div>
    </div>
    ${boardHudMarkup(debug, debugLove, city, debugChenxi)}
    <dialog class="love-dialog" aria-labelledby="love-title"></dialog>
    <dialog class="board-dialog" aria-labelledby="board-prompt"><form method="dialog">
      <h2 id="board-prompt"></h2><p class="board-detail"></p><div class="actions"></div>
    </form></dialog>
    <dialog class="event-dialog activity-dialog" aria-labelledby="activity-title"></dialog>
    <dialog class="assessment-dialog" aria-labelledby="assessment-title"></dialog>
    <dialog class="event-dialog" aria-labelledby="event-title" aria-describedby="event-text event-result">
      <form method="dialog">
        <div class="event-stage"></div>
        <div class="event-copy">
          <p class="event-label"></p><h2 id="event-title"></h2>
          <p id="event-text"></p><p class="event-result" id="event-result"></p>
          <div class="actions">
            <button class="action" value="offer" type="submit" hidden>還願</button>
            <button class="action" value="continue" type="submit" autofocus>確定</button>
          </div>
        </div>
      </form>
    </dialog>
  </main>`;
  const find = <T extends HTMLElement>(selector: string) =>
    app.querySelector<T>(selector)!;
  const viewport = find(".board-map");
  const routeOptions = find(".board-routes");
  const track = app.querySelector<SVGSVGElement>(".board-track")!;
  track.addEventListener("click", (event) => {
    if (routeOptions.hidden || !(event.target instanceof Element)) return;
    const tile = event.target.closest<SVGGElement>(".board-tile")?.dataset.tile;
    if (!tile) return;
    for (const button of routeOptions.querySelectorAll("button")) {
      if (button.value === tile) button.click();
    }
  });
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const media = matchMedia("(orientation: portrait)");
  if (debug) {
    const anchors = find<HTMLInputElement>("#scenery-anchors");
    anchors.onchange = () =>
      track.classList.toggle("show-scenery-anchors", anchors.checked);
  }
  const hud = boardHud(find(".board-controls"), board.turns, () =>
    openAudioSettings({
      reset: resetTutorial,
      onResetClose: () => {
        hud.closeMenu();
        readyHint();
      },
    }),
  );
  let orientation: Orientation = media.matches ? "portrait" : "landscape";
  const overview = find<HTMLButtonElement>("#overview");
  let overviewPreference: boolean | undefined;
  let walking = false;
  const rivalShieldEdge = city
    ? createRivalShieldEdge(
        viewport,
        () =>
          (orientation === "portrait" || overviewPreference === false) &&
          overview.getAttribute("aria-pressed") === "false",
      )
    : undefined;
  const camera = boardCamera(
    find(".board-world"),
    reducedMotion,
    rivalShieldEdge?.schedule,
  );
  function syncOverview(immediate = false) {
    const active =
      !walking &&
      routeOptions.hidden &&
      (overviewPreference ?? orientation === "landscape");
    overview.setAttribute("aria-pressed", String(active));
    camera.setOverview(active, immediate);
  }
  viewport.style.setProperty("--scene", `url("${maps[orientation]}")`);
  let view = boardView(
    track,
    board.layouts[orientation],
    orientation,
    board,
    save.gender,
    debug,
    maps[orientation],
    camera.follow,
  );
  if (city) {
    view.setPlayerJob(save.chenxi.job);
    view.setDistricts(save.chenxi.districts, save.chenxi.economy.signboards);
    view.setBeastLots(save.chenxi.economy.lots);
    scheduleChenxiIdlePreload(save.gender);
  }
  const mapStatus = createMapStatusFx(rivalShieldEdge?.sync);
  let facing = 1;
  let landed = save.boardTile;
  let pose: "stand" | "win" = "stand";
  let moving: { from: number; to: number; progress: number } | undefined;

  const orientationChange = new ResizeObserver(() => {
    const next = media.matches ? "portrait" : "landscape";
    if (next === orientation) {
      camera.snap();
      return;
    }
    orientation = next;
    viewport.style.setProperty("--scene", `url("${maps[orientation]}")`);
    hud.reorient();
    const rivalPose = view.rivalPose;
    view = boardView(
      track,
      board.layouts[orientation],
      orientation,
      board,
      save.gender,
      debug,
      maps[orientation],
      camera.follow,
    );
    if (city) {
      view.setPlayerJob(save.chenxi.job);
      view.setDistricts(save.chenxi.districts, save.chenxi.economy.signboards);
      view.setBeastLots(save.chenxi.economy.lots);
      view.setRivalAwake(save.chenxi.story.awakened);
    }
    if (moving) {
      facing = view.step(moving.from, moving.to, moving.progress);
    } else {
      view.place(landed, pose, facing);
    }
    if (city && save.chenxi.shadow.active)
      view.placeRival(save.chenxi.shadow.tile, rivalPose);
    if (city) mapStatus.sync(save, track);
    positionRoutes();
    syncOverview(true);
  });
  orientationChange.observe(viewport);

  const dialog = find<HTMLDialogElement>(".board-dialog");
  const eventDialog = find<HTMLDialogElement>(
    ".event-dialog:not(.activity-dialog)",
  );
  const loveDialog = find<HTMLDialogElement>(".love-dialog");
  const activityDialog = find<HTMLDialogElement>(".activity-dialog");
  const roll = find<HTMLButtonElement>("#roll");
  const dice = find(".dice");
  const total = find("#dice-total");
  const notice = find("#notice");
  const hints = schoolHints(find(".junior"), (flag) => {
    const tutorial = { ...save.tutorial, [flag]: true };
    save = { ...save, tutorial };
    // Keep the last turn checkpoint intact if a hint is dismissed while walking.
    persist(false, { ...saved, tutorial });
  });
  function juniorHint(flag: "dice" | "stats" | "fork") {
    return (
      save.stage === "junior" &&
      !save.tutorial.skipped &&
      !save.tutorial[flag] &&
      (flag === "fork" || save.turn < 3)
    );
  }
  function readyHint() {
    if (roll.disabled || stageFinished(board, save)) return;
    if (juniorHint("dice")) hints.show("dice", [roll], roll);
    else if (save.turn > 0 && juniorHint("stats"))
      hints.show("stats", [find(".hud-stats")], roll);
  }
  function resetTutorial() {
    hints.hide();
    save = { ...save, tutorial: tutorialDefaults() };
    persist(false);
  }
  const quizDialog = find<HTMLDialogElement>(".assessment-dialog");
  const navigation = Array.from(
    app.querySelectorAll<HTMLButtonElement>(
      ".board-controls .actions button:not(#map-hand), [aria-controls=hud-menu], #battle-hand, #chenxi-beast, #chenxi-items, #chenxi-stocks, #chenxi-shadow-dossier, #peek-hand",
    ),
  );
  syncOverview(true);
  overview.onclick = () => {
    overviewPreference = overview.getAttribute("aria-pressed") !== "true";
    syncOverview();
    hud.closeMenu();
  };

  notice.textContent = message;
  find("#board-gallery").dataset.audioAction = "";
  find<HTMLButtonElement>("#save").onclick = () => {
    hud.closeMenu(false);
    orientationChange.disconnect();
    actions.manualSave(save);
  };
  find<HTMLButtonElement>("#board-gallery").onclick = async () => {
    hud.closeMenu();
    if (await actions.gallery(save)) orientationChange.disconnect();
  };
  find<HTMLButtonElement>("#board-collection").onclick = () => {
    hud.closeMenu();
    return actions.collection(save);
  };
  find<HTMLButtonElement>("#export").onclick = () => {
    hud.closeMenu();
    actions.exportSave(save);
  };
  find<HTMLButtonElement>("#home").onclick = () => {
    orientationChange.disconnect();
    actions.home();
  };
  dialog.oncancel =
    eventDialog.oncancel =
    quizDialog.oncancel =
      (event) => event.preventDefault();

  function status() {
    hud.update(save);
  }

  function placePawn(nextPose: "stand" | "win") {
    pose = nextPose;
    landed = save.boardTile;
    view.place(landed, pose, facing);
  }

  async function animateStep(from: number, to: number) {
    playEffect("pawn_step");
    if (!reducedMotion) {
      await new Promise<void>((resolve) => {
        const started = performance.now();
        function frame(now: number) {
          const progress = Math.max(
            0,
            Math.min(1, (now - started) / walkStepMs),
          );
          moving = { from, to, progress };
          facing = view.step(from, to, progress);
          if (progress < 1) requestAnimationFrame(frame);
          else resolve();
        }
        frame(started);
      });
    }
    moving = undefined;
    placePawn("stand");
  }

  async function animateRival(from: number, to: number) {
    view.placeRival(from);
    if (!reducedMotion) {
      await new Promise<void>((resolve) => {
        const started = performance.now();
        function frame(now: number) {
          const progress = Math.min(
            1,
            (now - started) / chenxiMainline.shadow.stepMs,
          );
          view.drawRival(from, to, progress);
          rivalShieldEdge?.schedule();
          if (progress < 1) requestAnimationFrame(frame);
          else resolve();
        }
        frame(started);
      });
    } else {
      view.drawRival(from, to, 1);
    }
    view.placeRival(to);
    rivalShieldEdge?.schedule();
  }

  function prompt(
    title: string,
    detail = "",
    choices = ["確定"],
    stepGrid = false,
    cancel?: "block" | "decline",
  ) {
    find("#board-prompt").textContent = title;
    find(".board-detail").textContent = detail;
    const buttons = find(".board-dialog .actions");
    buttons.classList.toggle("step-options", stepGrid);
    buttons.innerHTML = choices
      .map(
        (choice, index) =>
          `<button class="action" value="${index}">${choice}</button>`,
      )
      .join("");
    return new Promise<number>((resolve) => {
      if (cancel)
        dialog.oncancel = (event) => {
          event.preventDefault();
          if (cancel === "decline") dialog.close("-1");
        };
      dialog.onclose = () => {
        dialog.oncancel = null;
        resolve(Number(dialog.returnValue));
      };
      openAudioDialog(dialog);
    });
  }

  function positionRoutes() {
    for (const button of routeOptions.querySelectorAll("button")) {
      const to = Number(button.value);
      const { x, y, angle, faceWidth, lift } = view.routePlacement(
        save.boardTile,
        to,
      );
      const heading = (angle * Math.PI) / 180;
      const dx = Math.cos(heading);
      const dy = Math.sin(heading);
      const separating = city && orientation === "landscape";
      const shift = separating
        ? button === routeOptions.lastElementChild
          ? 95
          : 40
        : 0;
      button.style.left = `calc(${x}% + ${dx * shift}px / var(--board-zoom, 1))`;
      button.style.top = `calc(${y}% - ${lift}cqw + ${dy * shift}px / var(--board-zoom, 1))`;
      button.style.setProperty("--route-face-width", `${faceWidth}cqw`);
      button.style.setProperty("--route-lift", `${lift}cqw`);
      button.style.setProperty("--route-angle", `${angle}deg`);
      button.style.setProperty("--caption-x", String(dx));
      button.style.setProperty("--caption-y", String(dy));
    }
  }

  async function chooseRoute(steps: number) {
    if (city && steps === 0) return;
    const routes = directions(board, save);
    if (routes.length < 2 || save.nextTile !== null) return;
    if (activeDeity(save)?.id === "lost-envoy") {
      // Pick on departure so an expiring deity cannot dictate the next turn.
      if (steps > 0) save = { ...save, nextTile: randomFork(save, routes) };
      return;
    }
    routeOptions.setAttribute(
      "aria-label",
      steps ? `岔路：還有 ${steps} 步` : "岔路：請選擇下一回合的前進方向",
    );
    const choice = await new Promise<number>((resolve) => {
      const buttons = routes.map((tile, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.value = String(tile);
        const label = index === 0 ? "主環" : "捷徑";
        button.setAttribute(
          "aria-label",
          city
            ? `${index === 0 ? label : "捷徑（單向到第 46 格）"}・往第 ${tile + 1} 格${index === 0 ? "小遊戲" : "卡片"}`
            : `${index === 0 ? "沿外圈" : "走捷徑"}・第 ${tile + 1} 格${{ ...chenxiTileLabels, ...tileLabels }[board.tiles[tile].kind]}`,
        );
        button.innerHTML = `<img src="${routeArrow}" alt="" draggable="false">`;
        if (city || stage === "junior") {
          const caption = document.createElement("span");
          caption.className = city
            ? "chenxi-route-caption"
            : "junior-route-caption";
          caption.textContent = city
            ? `${label}・還有 ${steps} 步`
            : index === 0
              ? "沿外圈"
              : "走捷徑";
          button.append(caption);
        }
        button.onclick = () => {
          hints.accept("fork");
          resolve(tile);
        };
        return button;
      });
      routeOptions.replaceChildren(...buttons);
      routeOptions.hidden = false;
      positionRoutes();
      syncOverview(true);
      buttons[0].focus({ preventScroll: true });
      if (juniorHint("fork")) hints.show("fork", buttons, buttons[0]);
    });
    save = { ...save, nextTile: choice };
    routeOptions.hidden = true;
    routeOptions.replaceChildren();
    syncOverview();
  }

  async function playEvent() {
    const before = save;
    const candidates = drawEventChoices(before);
    let selected = candidates[0];
    if (candidates.length > 1) {
      const index = await activityPrompt(activityDialog, {
        art: sceneArt("classroom"),
        speaker: "法律系技能",
        title: "選擇事件",
        choices: candidates.flatMap(({ outcome }) =>
          outcome.kind === "good" || outcome.kind === "bad"
            ? [
                {
                  name: outcome.story.title,
                  detail:
                    "change" in outcome ? changeText(outcome.change) : "有選擇",
                },
              ]
            : [],
        ),
        choiceLayout: "club-event",
      });
      selected = candidates[index];
    }
    let { save: updated, outcome, cashLoss } = selected;
    if (selected.choice && "pending" in outcome) {
      const index = await promptForEventChoice(
        activityDialog,
        before,
        selected.choice,
        await storyPresentation(outcome.story, before.gender),
      );
      const result = resolveChoiceEvent(before, selected.choice, index);
      if (!result) return false;
      updateCollection([], { choiceEvents: 1 });
      if (result.original) return false;
      updated = { ...result.save, experience: before.experience + 5 };
      outcome = {
        kind: outcome.kind,
        story: outcome.story,
        changes: result.changes,
        text: result.text,
      };
    }
    if (cashLoss && outcome.kind === "bad") {
      updated = (
        await insureCashEvent(
          (title, detail, choices, cancel) =>
            prompt(title, detail, choices, false, cancel),
          before,
          updated,
          cashLoss,
        )
      ).save;
      outcome = {
        ...outcome,
        change: { target: "cash", amount: updated.cash - before.cash },
      };
    }
    save = updated;
    status();
    const presentation = await eventPresentation(outcome, save.gender);
    const stage = eventDialog.querySelector<HTMLElement>(".event-stage")!;
    stage.dataset.tone = presentation.tone;
    stage.innerHTML = presentation.art;
    bindStoryArtFallback(stage, presentation.fallbackArt);
    eventDialog.querySelector<HTMLElement>(".event-label")!.textContent =
      presentation.label;
    find("#event-title").textContent = presentation.title;
    find("#event-text").textContent = presentation.text;
    find("#event-result").textContent = presentation.result;
    const offer = find<HTMLButtonElement>('.event-dialog [value="offer"]');
    const confirm = find<HTMLButtonElement>('.event-dialog [value="continue"]');
    offer.hidden = outcome.kind !== "offering";
    offer.disabled =
      outcome.kind !== "offering" || save.cash < deities[outcome.id].price;
    confirm.textContent = outcome.kind === "offering" ? "繼續附身" : "確定";
    if (outcome.kind === "offering" && offer.disabled) {
      find("#event-result").textContent += " ・ 現金不足";
    }
    await new Promise<void>((resolve) => {
      eventDialog.onclose = () => resolve();
      const effect =
        outcome.kind === "good"
          ? "event_good"
          : outcome.kind === "bad"
            ? "event_bad"
            : "id" in outcome
              ? "deity"
              : "dialog_open";
      openAudioDialog(eventDialog, effect);
    });
    if (outcome.kind === "offering" && eventDialog.returnValue === "offer") {
      save = payOffering(save);
      status();
    }
    stage.replaceChildren();
    return outcome.kind === "deity";
  }

  function showDice(values: number[]) {
    dice.innerHTML = values.map((value) => `<span>${value}</span>`).join("");
  }

  async function playQuiz(stage: BoardStage) {
    const attempt = startAssessment(
      stage === "junior" ? "juniorQuiz" : "quiz",
      save.seenQuestionIds,
      stage,
    );
    await new Promise<void>((resolve) => {
      showAssessment(
        quizDialog,
        attempt,
        save.stats.intellect,
        undefined,
        resolve,
      );
      openAudioDialog(quizDialog, "dialog_open", "mg_memory");
      find(".assessment-question").focus();
    });
    quizDialog.close();
    quizDialog.replaceChildren();
    const correct = scoreAttempt(attempt);
    const reward =
      stage === "junior" ? juniorQuizReward(correct) : quizReward(correct);
    const intellect = Math.min(9999, save.stats.intellect + reward.intellect);
    const gained = intellect - save.stats.intellect;
    save = {
      ...save,
      stats: { ...save.stats, intellect },
      cash: save.cash + reward.cash,
      exams: [...save.exams, { id: "quiz", correct }],
      seenQuestionIds: [
        ...new Set([
          ...save.seenQuestionIds,
          ...attempt.items.map(({ id }) => id),
        ]),
      ],
    };
    status();
    await prompt(
      "小考成績",
      `答對 ${correct}${stage === "junior" ? "／" : " ／ "}${attempt.items.length} 題・智力 ＋${gained}・現金 ＋${reward.cash} 元`,
    );
  }

  async function playClubVisit() {
    if (save.stage !== "junior") {
      const event = drawClubEvent(save);
      if (!event) return;
      const art = sceneArt(event.scene, "senior-girl");
      const choice = await activityPrompt(activityDialog, {
        art,
        speaker: "社團活動",
        title: event.title,
        text: event.text,
        choices: event.choices.map(({ name }) => ({ name })),
        choiceLayout: "club-event",
      });
      const result = settleClubEvent(save, event, choice);
      if (!result) return;
      save = result.save;
      status();
      await activityPrompt(activityDialog, {
        art,
        speaker: "社團活動",
        title: event.title,
        text: result.text,
        details: [result.changes.map(changeText).join("・")],
        choiceLayout: "club-event",
      });
      return;
    }
    const entry = juniorClub(save);
    if (entry && entry.visits > 0 && isClubId(entry.clubId)) {
      const club = clubs[entry.clubId];
      const art = sceneArt(
        entry.visits % 2 === 0 ? "clubroom" : "field",
        "senior-girl",
      );
      const index = await activityPrompt(activityDialog, {
        art,
        speaker: "社團學姊",
        title: club.name,
        choices: juniorClubChoices.map((name) => ({ name })),
        choiceLayout: "club-event",
      });
      const choice = juniorClubChoices[index];
      const options = clubIds.filter((id) => id !== entry.clubId);
      const next =
        choice === "轉社團"
          ? await activityPrompt(activityDialog, {
              art,
              speaker: "社團學姊",
              title: "轉社團",
              choices: options.map((id) => ({ name: clubs[id].name })),
              choiceLayout: "clubs",
            })
          : -1;
      const result = playJuniorClubChoice(save, choice, options[next]);
      if (!result) return;
      save = result.save;
      status();
      await activityPrompt(activityDialog, {
        art,
        speaker: "社團學姊",
        title: result.club.name,
        text: result.text,
        details: result.changes.length
          ? [result.changes.map(changeText).join("・")]
          : [],
      });
      return;
    }
    const visit = visitClub(save);
    if (!visit) return;
    save = visit.save;
    status();
    await activityPrompt(activityDialog, {
      art: sceneArt(visit.scene, "senior-girl"),
      speaker: "社團學姊",
      title: visit.club.name,
      text: visit.text,
      details: [
        visit.changes.map(changeText).join("・"),
        ...(visit.cash
          ? [changeText({ target: "cash", amount: visit.cash })]
          : []),
      ],
    });
  }

  async function automaticContest() {
    const match = nextMatch(save, "turn");
    if (!match) return;
    save = await playContest(activityDialog, quizDialog, save, match, false);
    status();
    persist();
  }

  async function contestTile() {
    const match = nextMatch(save, "tile");
    if (match)
      save = await playContest(activityDialog, quizDialog, save, match, true);
  }

  async function playTurn(
    stage: BoardStage,
    sports = false,
    random = Math.random,
  ) {
    if (roll.disabled || stageFinished(board, save)) return;
    hud.closeMenu(false);
    hints.accept("dice");
    hints.hide();
    playEffect("dice_roll");
    roll.disabled = true;
    navigation.forEach((button) => (button.disabled = true));
    notice.textContent = "";
    total.textContent = "";
    persist(false);
    const paid = turnaroundBonus(save);
    if (paid !== save) {
      save = paid;
      status();
      await prompt(turnaroundNotice);
    }
    const beforeDeity = save;
    const effect = deityTurnEffect(save);
    save = effect.cashLoss
      ? (
          await insureCashEvent(
            (title, detail, choices, cancel) =>
              prompt(title, detail, choices, false, cancel),
            save,
            effect.save,
            effect.cashLoss,
          )
        ).save
      : effect.save;
    const deityCashChange = save.cash - beforeDeity.cash;
    const draw = beforeRoll(save, random);
    save = draw.save;
    status();
    if (draw.notice) await prompt(draw.notice);
    const deity = activeDeity(save);
    if (effect.change && deity) {
      const change = effect.cashLoss
        ? { ...effect.change, amount: deityCashChange }
        : effect.change;
      await prompt(deities[deity.id].name, changeText(change));
    }

    const count = diceCount(save);
    const choices = stepChoices(save, count);
    let steps: number;
    if (choices.length) {
      showDice([]);
      const choice = await prompt(
        "步數童・指定步數",
        `這回合可以走 ${count}～${count * 6} 步。`,
        choices.map((value) => `${value} 步`),
        true,
      );
      steps = choices[choice];
      total.textContent = `指定 ${steps} 步`;
    } else {
      let range: (typeof majorTuning.sportsRanges)[number] | undefined;
      if (sports && yearlySkillAvailable(save, "sports")) {
        const index = await prompt(
          "體育系技能",
          "",
          ["小步（1–3）", "大步（4–6）", "這次不用"],
          false,
          "decline",
        );
        range = majorTuning.sportsRanges[index];
        if (range)
          save = { ...save, majorSkillYear: universityYear(save.turn) };
      }
      const animateRoll = async (values: number[]) => {
        if (!reducedMotion) {
          showDice([]);
          await playDiceFlight(
            find(".junior"),
            find(".board-map"),
            roll,
            values,
          );
        }
        showDice(values);
        return values;
      };
      let values = await animateRoll(rollDice(count, random, range));
      if (yearlySkillAvailable(save, "cs")) {
        const index = await prompt(
          "要用資工系技能重擲嗎？（每學年一次）",
          "",
          ["重擲", "不用"],
          false,
          "decline",
        );
        if (index === 0) {
          save = { ...save, majorSkillYear: universityYear(save.turn) };
          playEffect("dice_roll");
          values = await animateRoll(rollDice(count, random));
        }
      }
      status();
      const points = values.reduce((sum, value) => sum + value, 0);
      steps = walkingSteps(save, points);
      total.textContent =
        deity?.id === "lost-envoy"
          ? `共 ${points} 點・迷途使：走 ${steps} 步`
          : `共 ${points} 點`;
    }

    walking = steps > 0;
    await chooseRoute(steps);
    syncOverview();
    while (steps > 0) {
      const from = save.boardTile;
      const move = walkStep(board, save, steps);
      save = move.save;
      steps = move.steps;
      await animateStep(from, save.boardTile);
      status();
      if (move.reward) {
        placePawn("win");
        await prompt(
          `${steps ? "經過起點" : "停在起點"}，現金 ＋${move.reward.toLocaleString("zh-TW")} 元`,
        );
      }
      await chooseRoute(steps);
    }
    placePawn("stand");
    walking = false;
    syncOverview();
    const kind = board.tiles[save.boardTile].kind;
    const deityJustArrived = kind === "event" && (await playEvent());
    if (kind === "story") {
      const result = collectStory(save, stage, save.boardTile);
      save = result.save;
      status();
      if (result.fragment) {
        rememberStory(save);
        await showStoryFragment(result.fragment, save.gender);
      } else {
        await prompt("這段記憶你已經拼過了", "人生經驗 ＋3");
      }
    }
    if (kind === "quiz") await playQuiz(stage);
    if (kind === "club") await playClubVisit();
    if (kind === "contest") await contestTile();
    if (kind === "shop") {
      save = resetShopVisit(save);
      await promptForShop(activityDialog, save, (updated) => {
        save = updated;
        status();
      });
    }
    if (kind === "love") save = await playLoveTile(loveDialog, save);
    if (kind === "game") save = await playMinigame(activityDialog, save);

    const year = universityYear(save.turn);
    const finished = finishTurn(save, deityJustArrived);
    save = finished.save;
    playEffect("turn");
    status();
    persist();
    if (finished.turnaroundStarted)
      await prompt("否極泰來！", "水星逆行已結束。接下來 3 回合為否極泰來。");
    if (stageFinished(board, save)) {
      orientationChange.disconnect();
      complete?.(save);
      return;
    }
    if (stage === "university" && universityYear(save.turn) !== year)
      await prompt(`升上${universityYears[universityYear(save.turn) - 1]}`);
    await automaticContest();
    roll.disabled = false;
    roll.focus();
    navigation.forEach((button) => (button.disabled = false));
    readyHint();
  }

  function persist(showNotice = true, checkpoint = save) {
    try {
      actions.autoSave(checkpoint);
      saved = checkpoint;
      if (showNotice) notice.textContent = "已自動存檔。";
    } catch {
      notice.textContent = "無法自動存檔，請確認瀏覽器允許儲存網站資料。";
    }
  }

  status();
  placePawn("stand");
  if (board.stage === "chenxi") {
    view.setRivalAwake(save.chenxi.story.awakened);
    view.placeRival(save.chenxi.shadow.active ? save.chenxi.shadow.tile : null);
    mapStatus.sync(save, track);
    bindShieldPeek(viewport, (ms) => {
      const point = view.rivalPoint();
      if (point) camera.peek(point, ms);
    });
    bindChenxiTurns({
      app,
      prompt: (title, detail, choices, cancel) =>
        prompt(title, detail, choices, false, cancel),
      roll,
      debug: debugChenxi,
      showStarterCards: actions.showStarterCards,
      home: actions.home,
      persist,
      getSave: () => save,
      update(updated, refresh = true) {
        const wins = updated.chenxi.battles.wins - save.chenxi.battles.wins;
        if (wins > 0) updateCollection([], { wins });
        const districtsChanged =
          save.chenxi.districts !== updated.chenxi.districts;
        const lotsChanged =
          save.chenxi.economy.lots !== updated.chenxi.economy.lots;
        const signboardsChanged =
          save.chenxi.economy.signboards !== updated.chenxi.economy.signboards;
        save = updated;
        view.setPlayerJob(save.chenxi.job);
        view.setRivalAwake(save.chenxi.story.awakened);
        if (lotsChanged) view.setBeastLots(save.chenxi.economy.lots);
        if (districtsChanged || signboardsChanged)
          view.setDistricts(
            save.chenxi.districts,
            save.chenxi.economy.signboards,
          );
        mapStatus.sync(save, track);
        if (refresh) status();
      },
      place: () => placePawn("stand"),
      animateStep,
      placeRival(tile, pose) {
        view.placeRival(tile, pose);
        mapStatus.sync(save, track);
      },
      pulseMapShield: mapStatus.pulse,
      animateRival,
      rivalDice(values) {
        showDice(values);
        total.textContent = `影擲出 ${values.reduce((sum, value) => sum + value, 0)} 點`;
      },
      chooseRoute,
      follow(active) {
        walking = active;
        syncOverview();
      },
      lock(active) {
        if (active) hud.closeMenu(false);
        roll.disabled = active;
        navigation.forEach((button) => (button.disabled = active));
      },
      async dice(values) {
        if (!reducedMotion) {
          showDice([]);
          await playDiceFlight(find(".junior"), viewport, roll, values);
        }
        showDice(values);
        total.textContent = `共 ${values.reduce((sum, value) => sum + value, 0)} 點`;
      },
    });
    return;
  }
  const stage = board.stage;
  roll.onclick = () => void playTurn(stage);
  if (debugLove) {
    find<HTMLButtonElement>("#debug-love").onclick = async () => {
      if (roll.disabled || stageFinished(board, save)) return;
      hud.closeMenu(false);
      roll.disabled = true;
      navigation.forEach((button) => (button.disabled = true));
      const tile = board.tiles.findIndex(({ kind }) => kind === "love");
      save = { ...save, boardTile: tile, previousTile: null, nextTile: null };
      placePawn("stand");
      save = await playLoveTile(loveDialog, save);
      status();
      persist();
      navigation.forEach((button) => (button.disabled = false));
      roll.disabled = false;
      roll.focus();
    };
  }
  find("h1").focus({ preventScroll: true });

  if (!city)
    find<HTMLButtonElement>("#sports-skill").onclick = () => {
      if (stage === "university") void playTurn(stage, true);
    };

  async function startBoard() {
    const needsClub = clubChoice(save, stage);
    if (!needsClub && !nextMatch(save, "turn")) return;
    hud.closeMenu(false);
    roll.disabled = true;
    navigation.forEach((button) => (button.disabled = true));
    if (needsClub) {
      save = await promptForClub(activityDialog, save, stage);
      status();
      persist(!message);
    }
    await automaticContest();
    roll.disabled = false;
    navigation.forEach((button) => (button.disabled = false));
    roll.focus();
  }

  void startBoard().then(readyHint);
}
