import {
  directCityStart,
  entranceSubjects,
  majorIds,
  majors,
  subjectLabels,
  type MajorId,
} from "./data/majors";
import { majorRequirements } from "./game/majors";
import { fallbackJob } from "./data/chenxi-jobs";
import { jobArt } from "./chenxi-job-art";
import { confirmReplayChenxi } from "./boss-result-view";
import { configureNgPlus } from "./chenxi-plus-view";
import type { ChenxiReplayOptions } from "./game/chenxi-ngplus";
import { preloadStoryCgs } from "./chenxi-tiles/clue-art";
import { preloadHunterCgs } from "./chenxi-tiles/hunter-art";
import { canReplayChenxi, restartChenxi } from "./game/boss-flow";
import { chenxiBoard } from "./data/chenxi-board";
import { enterChenxi } from "./game/chenxi";
import { playEffect, setMusic } from "./audio";
import { openAudioSettings } from "./audio-settings";
import { boardMusic } from "./board-music";
import { showCollection, updateCollection } from "./collection-view";
import { collectionSaves } from "./game/collection";
import {
  juniorOpening,
  restartStage,
  snapshotStage,
  storyEnding,
} from "./game/main-story";
import {
  confirmStoryRestart,
  openStoryGallery,
  playTrueStoryEnding,
  rememberStory,
  showBittersweet,
  showStoryFragment,
  stageStoryReminder,
  graduationCg,
} from "./story-view";
import { showChenxiBoard, showStageBoard } from "./junior-board";
import { preloadSchool } from "./board-view";
import {
  isBoardStage,
  schoolBoards,
  type SchoolBoard,
  type BoardStage,
} from "./data/school-board";
import {
  enterSchool,
  finishEntrance,
  graduate,
  settleEntranceResult,
} from "./game/school";
import { graduationDetails, introArt, endingScene } from "./school-view";
import firstJob from "../art/cg_first_job_final.jpg";
import { portraitCg } from "./portrait-art";
import { assets, preloadOpening } from "./assets";
import {
  BLOOD_TYPES,
  calculateOpening,
  daysInMonth,
  seasonFor,
  STAT_LABELS,
  zodiacFor,
  type Birthday,
  type Profile,
  type Stat,
} from "./game/opening";
import {
  createSave,
  exportSave,
  importSave,
  saveStorage,
  SLOT_NAMES,
  type Save,
} from "./game/saves";
import { stageFinished } from "./game/board";
import { startAssessment } from "./game/questions";
import { resultScene, scoreText, showAssessment } from "./exam-view";
import "./style.css";

const app = document.querySelector<HTMLElement>("#app")!;
app.addEventListener(
  "error",
  ({ target }) => {
    if (!(target instanceof HTMLImageElement)) return;
    const fallback = target.dataset.portraitFallback;
    if (fallback) {
      delete target.dataset.portraitFallback;
      target.src = fallback;
    }
  },
  true,
);
const debugSlots = saveStorage({
  getItem: (key) => localStorage.getItem(`${key}:debug-chenxi`),
  setItem: (key, value) => localStorage.setItem(`${key}:debug-chenxi`, value),
});
const slots = saveStorage({
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
});
const gameName = "未來人生・進行曲";
type SlotMode = "load" | "write" | "import" | "replay";

function element<T extends HTMLElement>(selector: string) {
  return app.querySelector<T>(selector)!;
}
function action(id: string, handler: () => void | Promise<void>) {
  element<HTMLButtonElement>("#" + id).onclick = handler;
}
function backdrop(scene: keyof Pick<typeof assets, "title" | "junior">) {
  const { portrait, landscape } = assets[scene];
  return `<picture class="backdrop"><source media="(orientation: portrait)" srcset="${portrait}"><img src="${landscape}" alt=""></picture>`;
}
function button(id: string, text: string, disabled = false) {
  return `<button id="${id}" class="action" type="button" ${disabled ? "disabled" : ""}>${text}</button>`;
}
function show(content: string, focus = true) {
  app.innerHTML = content;
  if (focus) {
    const heading = app.querySelector("h1");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus();
    }
  }
}
function panel(title: string, content: string, scene?: "junior") {
  show(`<div class="stage interior">${scene ? backdrop(scene) : ""}
    <section class="panel"><h1>${title}</h1>${content}<p id="notice" role="status"></p></section></div>`);
}
function notice(error: unknown) {
  element("#notice").textContent =
    error instanceof Error ? error.message : "操作失敗，請再試一次。";
}
function readSlots() {
  return SLOT_NAMES.map((_, slot) => {
    try {
      const debug =
        slot === 0 &&
        new URLSearchParams(location.search).get("debug") === "chenxi"
          ? debugSlots.read(slot)
          : null;
      const existing = slots.read(slot);
      const useDebug = !!debug && (!existing || canReplayChenxi(debug));
      return {
        save: useDebug ? debug : existing,
        unreadable: false,
        storage: useDebug ? debugSlots : slots,
      };
    } catch {
      return { save: null, unreadable: true, storage: slots };
    }
  });
}

function storedCollectionSaves() {
  return collectionSaves(slots.read);
}

function openCollection(save?: Save) {
  const saves = storedCollectionSaves();
  const record = updateCollection(save ? [...saves, save] : saves);
  const latest = saves.reduce<Save | undefined>(
    (recent, entry) =>
      !recent || Date.parse(entry.updatedAt) > Date.parse(recent.updatedAt)
        ? entry
        : recent,
    undefined,
  );
  return showCollection(record, save?.gender ?? latest?.gender);
}

function writeSlot(storage: typeof slots, slot: number, save: Save) {
  storage.write(slot, save);
  updateCollection([save]);
}

function title() {
  setMusic("title");
  const records = readSlots();
  updateCollection(storedCollectionSaves());
  const debug = new URLSearchParams(location.search).get("debug");
  const debugChenxi = debug === "chenxi";
  // TEMPORARY TEST ENTRY — only visible with ?debug=1
  const tempChenxi =
    debug === "1"
      ? '<button id="temp-chenxi" class="action" type="button" data-temp-test="chenxi">臨時測試：前往晨曦市</button>'
      : "";
  show(`<div class="stage title">${backdrop("title")}
    <h1 class="brand"><img alt="${gameName}" src="${assets.logo}"></h1>
    <nav class="title-actions" aria-label="遊戲選單">
      ${button("start", "從頭開始")}
      ${button("direct-city", "直接出社會")}
      ${records.some(({ save }) => save) ? button("continue", "繼續遊戲") : ""}
      ${records.some(({ save }) => canReplayChenxi(save)) ? button("replay-chenxi", "重玩晨曦市") : ""}
      ${tempChenxi}
      <p id="notice" role="status"></p>
    </nav>
    <details class="title-extras">
      <summary>其他</summary>
      <div class="title-extras-actions">
      ${button("gallery", "記憶畫廊")}
      ${button("collection", "圖鑑")}
      ${button("import", "匯入存檔")}
      <button id="title-audio" class="action" type="button" data-audio-action>音訊設定</button>
      ${debugChenxi ? button("debug-chenxi", "除錯：前往晨曦市") : ""}
      </div>
      <input type="file" id="file" accept=".json,application/json" hidden>
    </details>
  </div>`);
  const extras = element<HTMLDetailsElement>(".title-extras");
  extras.onkeydown = (event) => {
    if (event.key !== "Escape" || !extras.open) return;
    event.preventDefault();
    extras.open = false;
    extras.querySelector("summary")?.focus();
  };
  action("title-audio", () => openAudioSettings());
  action("start", () => setup());
  action("direct-city", () => setup(initialProfile, true));
  if (debugChenxi) action("debug-chenxi", startFreshChenxiDebug);
  if (tempChenxi) action("temp-chenxi", startFreshChenxiDebug);
  if (records.some(({ save }) => save))
    action("continue", () => selectSlot("load"));
  if (records.some(({ save }) => canReplayChenxi(save)))
    action("replay-chenxi", () => selectSlot("replay"));
  const file = element<HTMLInputElement>("#file");
  element("#gallery").dataset.audioAction = "";
  action("gallery", () =>
    openStoryGallery(undefined, records.find(({ save }) => save)?.save?.gender),
  );
  action("collection", () => openCollection());
  action("import", () => file.click());
  file.onchange = async () => {
    const selected = file.files?.[0];
    file.value = "";
    if (!selected) return;
    try {
      if (selected.size > 1024 * 1024) throw new Error("存檔檔案超過 1 MB。");
      selectSlot("import", importSave(await selected.text()));
    } catch (error) {
      if (file.isConnected) notice(error);
    }
  };
}

const initialProfile: Profile = {
  gender: "boy",
  name: "",
  birthday: { month: 3, day: 21 },
  bloodType: "A",
};
const options = (values: readonly (string | number)[], suffix = "") =>
  values
    .map((value) => `<option value="${value}">${value}${suffix}</option>`)
    .join("");
const numbers = (length: number) =>
  Array.from({ length }, (_, index) => index + 1);
const portrait = (gender: Profile["gender"], careerUrl?: string) =>
  `<span class="portrait"><img src="${careerUrl ?? assets.heroes.junior[gender]}" ${careerUrl ? `data-portrait-fallback="${assets.heroes.junior[gender]}"` : ""} alt=""></span>`;

function careerPortrait(save: Save) {
  if (save.stage !== "chenxi") return undefined;
  const art = jobArt(save.chenxi.job, save.gender, "portrait");
  return art.fallback ? undefined : art.url;
}

function setup(profile = initialProfile, direct = false) {
  function setupPortrait(gender: Profile["gender"]) {
    if (!direct) return portrait(gender);
    const art = jobArt(fallbackJob, gender, "stand");
    return portrait(gender, art.fallback ? undefined : art.url);
  }

  panel(
    direct ? "直接出社會" : "建立你的角色",
    `<form id="profile">
    <div class="setup-grid">
      <fieldset class="characters"><legend>選擇主角</legend>
        <div class="hero-options">
          <label><input type="radio" name="gender" value="boy">${setupPortrait("boy")}男主角</label>
          <label><input type="radio" name="gender" value="girl">${setupPortrait("girl")}女主角</label>
        </div>
      </fieldset>
      <div class="fields">
        <label class="wide">名字<input id="name" name="name" required maxlength="20" autocomplete="off" placeholder="輸入角色名字"></label>
        <fieldset class="wide birthday"><legend>生日</legend>
          <select id="month" aria-label="出生月份">${options(numbers(12), " 月")}</select>
          <select id="day" aria-label="出生日期"></select>
        </fieldset>
        <div>星座 <output id="zodiac" aria-label="星座"></output></div>
        <label>血型<select id="blood">${options(Object.keys(BLOOD_TYPES), " 型")}</select></label>
        <div class="wide">出生季節 <output id="season" aria-label="出生季節"></output></div>
      </div>
    </div>
    <div class="actions">${button("back", direct ? "返回" : "回標題")}<button class="action" type="submit">${direct ? "開始" : "查看開局結果"}</button></div>
  </form>`,
  );
  const name = element<HTMLInputElement>("#name");
  const month = element<HTMLSelectElement>("#month");
  const day = element<HTMLSelectElement>("#day");
  const zodiac = element<HTMLOutputElement>("#zodiac");
  const season = element<HTMLOutputElement>("#season");
  const blood = element<HTMLSelectElement>("#blood");
  element<HTMLInputElement>(`[name=gender][value=${profile.gender}]`).checked =
    true;
  name.value = profile.name;
  blood.value = profile.bloodType;
  function sync(birthday: Birthday) {
    month.value = String(birthday.month);
    day.innerHTML = options(numbers(daysInMonth(birthday.month)), " 日");
    day.value = String(birthday.day);
    zodiac.value = `${zodiacFor(birthday)[0]}座`;
    season.value = seasonFor(birthday.month)[0];
  }
  sync(profile.birthday);
  const currentBirthday = () => ({
    month: Number(month.value),
    day: Number(day.value),
  });
  month.onchange = () =>
    sync({
      month: Number(month.value),
      day: Math.min(Number(day.value), daysInMonth(Number(month.value))),
    });
  day.onchange = () => sync(currentBirthday());
  name.oninput = () => name.setCustomValidity("");
  element<HTMLFormElement>("#profile").onsubmit = (event) => {
    event.preventDefault();
    if (!name.value.trim()) {
      name.setCustomValidity("請輸入角色名字。");
      name.reportValidity();
      return;
    }
    const chosen: Profile = {
      name: name.value.trim(),
      gender: element<HTMLInputElement>("[name=gender]:checked")
        .value as Profile["gender"],
      birthday: currentBirthday(),
      bloodType: blood.value as Profile["bloodType"],
    };
    if (!direct) return confirmOpening(chosen);
    if (!confirmOverwrite()) return;
    const { stat, cash, major } = directCityStart;
    arriveChenxi({
      ...graduate(createSave(chosen)),
      stats: { intellect: stat, morality: stat, charm: stat, fitness: stat },
      cash,
      major,
    });
  };
  action("back", title);
}

function character(save: Save) {
  return `<div class="character">${portrait(save.gender, careerPortrait(save))}<div>
      <h2 id="character-name"></h2>
      <p>${save.gender === "boy" ? "男主角" : "女主角"} · ${save.birthday.month} 月 ${save.birthday.day} 日</p>
      <p>${save.zodiac}座 · ${save.bloodType} 型 · ${save.season}</p>
    </div></div>
    <dl class="stats">${(Object.keys(STAT_LABELS) as Stat[])
      .map(
        (stat) =>
          `<div><dt>${STAT_LABELS[stat]}</dt><dd>${save.stats[stat].toLocaleString("zh-TW")}</dd></div>`,
      )
      .join("")}
      <div class="cash"><dt>現金</dt><dd>${save.cash.toLocaleString("zh-TW")} 元</dd></div>
    </dl>`;
}
function confirmOverwrite() {
  return (
    !readSlots()[0].save ||
    window.confirm("開始新人生將覆蓋自動存檔。確定開始嗎？")
  );
}

function confirmOpening(profile: Profile) {
  const save = createSave(profile);
  const { bonuses } = calculateOpening(profile.birthday, profile.bloodType);
  panel(
    "確認開局結果",
    `${character(save)}
    <h2>開局加成</h2>
    <ul class="bonuses">${bonuses
      .map(
        ({ source, entries }) =>
          `<li><strong>${source}</strong> ${entries.map(([stat, value]) => `${STAT_LABELS[stat]} ＋${value}`).join("、")}</li>`,
      )
      .join("")}</ul>
    <div class="actions">${button("edit", "返回修改")}${button("confirm", "確認開局")}</div>`,
  );
  element("#character-name").textContent = save.name;
  action("edit", () => setup(profile));
  const confirm = element<HTMLButtonElement>("#confirm");
  action("confirm", async () => {
    try {
      if (!confirmOverwrite()) return;
      confirm.disabled = true;
      await showStoryFragment(juniorOpening, save.gender);
      const updated = snapshotStage({
        ...save,
        storyFragments: [juniorOpening.id],
      });
      board(updated, persistExam(updated));
    } catch {
      notice(new Error("無法自動存檔，請確認瀏覽器允許儲存網站資料。"));
    } finally {
      confirm.disabled = false;
    }
  });
}

function board(save: Save, message = "", showStarterCards = false): void {
  rememberStory(save);
  if (save.stage === "chenxi") {
    setMusic(boardMusic(save.stage));
    void loadChenxi(save, message, { ...boardNavigation(), showStarterCards });
    return;
  }
  if (save.examResultPending) return schoolResult(save, message);
  if (save.stage === "earlyExit" || save.stage === "graduated")
    return showEnding(save, message);
  if (!isBoardStage(save.stage)) {
    panel(
      "國中棋盤（下一步製作中）",
      `${character(save)}${endingActions()}`,
      "junior",
    );
    element("#character-name").textContent = save.name;
    element("#notice").textContent = message;
    bindEndingActions(save);
    return;
  }

  const school = schoolBoards[save.stage];
  if (save.stage === "high" && save.entranceAttempt) return schoolExam(save);
  setMusic(boardMusic(school.stage));
  if (stageFinished(school, save)) {
    void completeSchool(save);
    return;
  }
  if (school.stage === "junior") return openBoard(save, school, message);
  void loadSchool(save, school, message);
}

function boardNavigation() {
  return {
    autoSave: (updated: Save) => writeSlot(slots, 0, updated),
    manualSave: (updated: Save) => selectSlot("write", updated),
    exportSave: download,
    home: title,
    gallery,
    collection: openCollection,
  };
}

function openBoard(save: Save, school: SchoolBoard, message: string) {
  showStageBoard(app, save, school, message, {
    ...boardNavigation(),
    complete: (save) => void completeSchool(save),
  });
}

async function loadChenxi(
  save: Save,
  message: string,
  navigation: ReturnType<typeof boardNavigation> & {
    showStarterCards?: boolean;
  } = boardNavigation(),
) {
  // Preload the story CGs beside the existing board loading, outside its gate.
  preloadHunterCgs(save.gender);
  preloadStoryCgs(save.gender);
  panel(
    "正在載入晨曦市",
    '<progress id="chenxi-progress" aria-label="晨曦市素材載入進度"></progress>',
  );
  const progress = element<HTMLProgressElement>("#chenxi-progress");
  try {
    await preloadSchool(
      chenxiBoard,
      save.gender,
      (done, total) => {
        progress.max = total;
        progress.value = done;
      },
      undefined,
      save.chenxi.job,
    );
  } catch {
    panel(
      "晨曦市素材載入失敗",
      `<div class="actions">${button("retry-chenxi", "重試")}${button("home", "回標題")}</div>`,
    );
    action("retry-chenxi", () => loadChenxi(save, message, navigation));
    action("home", title);
    return;
  }
  showChenxiBoard(app, save, message, navigation);
}

async function loadSchool(save: Save, school: SchoolBoard, message: string) {
  const stage = school.stage;
  if (stage === "junior") return;
  const needsIntro = !save.stageIntroSeen.includes(stage);
  panel(
    "正在載入校園",
    '<progress id="school-progress" aria-label="校園素材載入進度"></progress>',
  );
  const progress = element<HTMLProgressElement>("#school-progress");
  try {
    await preloadSchool(
      school,
      save.gender,
      (done, total) => {
        progress.max = total;
        progress.value = done;
      },
      needsIntro ? introArt(stage, save.gender) : undefined,
    );
  } catch {
    panel(
      "校園素材載入失敗",
      `<div class="actions">${button("retry-school", "重試")}${button("home", "回標題")}</div>`,
    );
    action("retry-school", () => loadSchool(save, school, message));
    action("home", title);

    return;
  }

  if (!needsIntro) return openBoard(save, school, message);
  playEffect("turn");
  const heading = stage === "high" ? "升上高中" : "進入大學";
  const dialogue =
    stage === "high"
      ? "新制服的口袋終於裝得下兩枝筆了。聽說模擬考的題目也增加了。"
      : "選課系統還在轉圈，你已經先研究完校門口的宵夜地圖。";
  show(
    endingScene(
      heading,
      `<img class="school-hero" src="${introArt(stage, save.gender)}" alt="">
    <p>${dialogue}</p><div class="actions">${button("begin-stage", "開始")}</div>`,
      school.maps[
        matchMedia("(orientation: portrait)").matches ? "portrait" : "landscape"
      ],
    ),
  );
  action("begin-stage", () => {
    const updated = {
      ...save,
      stageIntroSeen: [...save.stageIntroSeen, stage],
      updatedAt: new Date().toISOString(),
    };
    openBoard(updated, school, persistExam(updated));
  });
}

async function replay(save: Save, stage: BoardStage) {
  const restarted = restartStage(save, stage);
  if (!restarted || !(await confirmStoryRestart(stage))) return false;
  board(restarted, persistExam(restarted));
  return true;
}

async function gallery(save: Save) {
  let restarted = false;
  await openStoryGallery(save, save.gender, async (stage) => {
    restarted = await replay(save, stage);
    return restarted;
  });
  return restarted;
}

async function completeSchool(save: Save): Promise<void> {
  if (isBoardStage(save.stage)) {
    const stage = save.stage;
    while (true) {
      const choice = await stageStoryReminder(save, stage);
      if (choice === "next") break;
      if (choice === "restart" && (await replay(save, stage))) return;
      if (choice === "gallery" && (await gallery(save))) return;
    }
  }
  if (save.stage === "university") {
    const completed = graduate(save);
    return showEnding(completed, persistExam(completed));
  }
  if (save.stage === "junior") {
    const updated = snapshotStage(
      enterSchool({ ...save, education: "junior" }, "high"),
    );
    return board(updated, persistExam(updated));
  }
  if (save.stage === "high") schoolExam(save);
}

function persistExam(save: Save) {
  try {
    writeSlot(slots, 0, save);
    return "";
  } catch {
    return "無法自動存檔，請確認瀏覽器允許儲存網站資料。";
  }
}

function schoolExam(save: Save) {
  setMusic("mg_memory");
  const attempt =
    save.entranceAttempt ??
    startAssessment("universityEntrance", save.seenQuestionIds);
  const inProgress = { ...save, entranceAttempt: attempt };
  show('<main class="stage assessment-screen"></main>', false);
  function persistProgress() {
    const warning = element(".assessment-save");
    warning.textContent = persistExam({
      ...inProgress,
      updatedAt: new Date().toISOString(),
    });
    warning.hidden = !warning.textContent;
  }
  showAssessment(
    element("main"),
    attempt,
    save.stats.intellect,
    persistProgress,
    () => {
      const completed = finishEntrance(save, attempt);
      schoolResult(completed, persistExam(completed));
    },
  );
  persistProgress();
}

function schoolResult(save: Save, message: string) {
  const scores = save.entranceScores;
  const choices = scores
    ? majorIds.map((id) => {
        const requirements = majorRequirements(id, scores, save.stats);
        const missing = requirements.filter((req) => req.missing);
        return { id, requirements, missing };
      })
    : [];
  // A result saved before subject scores existed has already settled the stage.
  const passed = scores
    ? choices.some(({ missing }) => !missing.length)
    : save.stage === "university";
  const list = choices
    .map(
      ({
        id,
        requirements,
        missing,
      }) => `<li><button class="action" type="button" data-major="${id}" ${missing.length ? "disabled" : ""}>
    <strong>${majors[id].name}</strong>
    <span>${requirements.map(({ label, minimum, unit }) => `${label} ≥ ${minimum}${unit}`).join("・")}</span>
    <span>${majors[id].skill}</span>
    ${missing.length ? `<small>${missing.map(({ label, missing, unit }) => `${label}還差 ${missing}${unit}`).join("・")}</small>` : ""}
  </button></li>`,
    )
    .join("");
  setMusic(passed ? "board_high" : "story");
  show(
    resultScene(
      "大學聯考放榜",
      `
    ${scores ? `<ul class="subject-scores">${entranceSubjects.map((subject) => `<li>${subjectLabels[subject]} ${scores[subject]} 分</li>`).join("")}</ul>` : ""}
    ${!passed ? "<h2>未錄取</h2>" : scores ? "<h2>選擇科系</h2>" : "<h2>錄取！</h2>"}
    ${list ? `<ul class="major-options">${list}</ul>` : ""}
    ${!passed || !scores ? `<div class="actions">${button("continue-result", passed ? "前往大學篇" : "查看結局")}</div>` : ""}
  `,
      passed,
    ),
  );
  const advance = (major?: MajorId) => {
    playEffect("turn");
    const updated = snapshotStage(
      scores
        ? settleEntranceResult(save, major)
        : {
            ...save,
            examResultPending: false,
            updatedAt: new Date().toISOString(),
          },
    );
    board(updated, persistExam(updated));
  };
  if (app.querySelector("#continue-result"))
    action("continue-result", () => advance());
  app.querySelectorAll<HTMLButtonElement>("[data-major]").forEach((choice) => {
    choice.dataset.audioAction = "";
    choice.onclick = () => advance(choice.dataset.major as MajorId);
  });
  element("#notice").textContent = message;
}

function showEnding(save: Save, message: string) {
  setMusic("story");
  const graduated =
    save.ending === "universityGraduate" || save.stage === "graduated";
  const exam = [...save.exams]
    .reverse()
    .find(({ id }) => id === "universityEntrance");
  const title = graduated ? "大學畢業" : "聯考落榜";
  const copy = graduated
    ? "<p>畢業帽飛起來的那一刻，連趕報告的鬧鐘也終於可以關掉了。</p>"
    : "<p>畢業證書已經到手。下一份考卷可能是午餐訂單，答錯還能加點。</p><p>學歷：高中畢業</p><p>部分知識型職業不能選</p>";
  show(
    endingScene(
      title,
      `${copy}
    ${!graduated && storyEnding(save) ? `<p>${storyEnding(save)}</p>` : ""}
    ${!graduated && exam ? `<p>${scoreText(exam.correct, save.entranceScores !== null)}</p>` : ""}
    <div class="actions">${button("advance-ending", graduated ? "查看結算" : "前往晨曦市")}</div>
    ${graduated ? "" : endingActions(save)}`,
      graduated
        ? graduationCg(save.gender)
        : { landscape: firstJob, portrait: portraitCg("cg_first_job") },
    ),
  );
  element("#notice").textContent = message;
  if (!graduated) bindEndingActions(save);
  action("advance-ending", () =>
    graduated ? finishStory(save) : arriveChenxi(save),
  );
}

async function finishStory(save: Save) {
  if (storyEnding(save) === "true") {
    await playTrueStoryEnding(save.gender);
    rememberStory(save, true);
    updateCollection([save]);
  } else {
    while (true) {
      const choice = await showBittersweet(save);
      if (choice === "next") break;
      if (choice === "gallery" && (await gallery(save))) return;
      if (choice === "collection") await openCollection(save);
      if (
        choice.startsWith("restart:") &&
        (await replay(save, choice.slice(8) as BoardStage))
      )
        return;
    }
  }
  showGraduation(save);
}

function endingActions(save?: Save) {
  return `<div class="actions">${button("save", "儲存到存檔格")}${button("export", "匯出存檔")}${button("home", "回標題")}${
    save
      ? button("ending-gallery", "記憶畫廊") +
        button("ending-collection", "圖鑑") +
        Object.keys(save.stageSnapshots)
          .map((stage) =>
            button(
              `ending-restart-${stage}`,
              `從${stage === "junior" ? "國中" : stage === "high" ? "高中" : "大學"}起點重玩`,
            ),
          )
          .join("")
      : ""
  }</div>`;
}

function bindEndingActions(save: Save) {
  action("save", () => selectSlot("write", save));
  action("export", () => download(save));
  action("home", title);
  if (app.querySelector("#ending-gallery"))
    action("ending-gallery", async () => {
      await gallery(save);
    });
  if (app.querySelector("#ending-collection"))
    action("ending-collection", () => openCollection(save));
  for (const stage of Object.keys(save.stageSnapshots) as BoardStage[]) {
    if (app.querySelector(`#ending-restart-${stage}`))
      action(`ending-restart-${stage}`, async () => {
        await replay(save, stage);
      });
  }
}

function showGraduation(save: Save) {
  show(
    endingScene(
      "大學畢業結算",
      `${graduationDetails(save)}
    <div class="actions">${button("next-chapter", "前往晨曦市")}</div>${endingActions(save)}`,
      graduationCg(save.gender),
      true,
    ),
  );
  element("#graduate-name").textContent = save.name;
  bindEndingActions(save);
  action("next-chapter", () => arriveChenxi(save));
}

function arriveChenxi(save: Save) {
  const city = enterChenxi(save);
  let message = "";
  try {
    writeSlot(slots, 0, city);
  } catch {
    message = "無法自動存檔，請確認瀏覽器允許儲存網站資料。";
  }
  board(city, message, city !== save && !save.chenxiStart);
}

function startFreshChenxiDebug() {
  startChenxiDebug({
    ...createSave({ ...initialProfile, name: "晨曦旅人" }),
    stage: "graduated",
    education: "university",
    ending: "universityGraduate",
    cash: 200000,
    stats: { intellect: 600, morality: 600, fitness: 600, charm: 600 },
  });
}

function startChenxiDebug(save: Save) {
  setMusic(boardMusic("chenxi"));
  const navigation = boardNavigation();
  void loadChenxi(enterChenxi(save), "", {
    ...navigation,
    autoSave: (updated) => writeSlot(debugSlots, 0, updated),
    showStarterCards: save.stage !== "chenxi" && !save.chenxiStart,
  });
}

function download(save: Save) {
  const url = URL.createObjectURL(
    new Blob([exportSave(save)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "未來人生-存檔.json";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function selectSlot(mode: SlotMode, pending?: Save) {
  setMusic("title");
  const records = readSlots();
  const heading = {
    load: "繼續遊戲",
    write: "儲存遊戲",
    import: "匯入存檔",
    replay: "重玩晨曦市",
  }[mode];
  const available = SLOT_NAMES.map((label, index) => ({
    label,
    index,
    ...records[index],
  })).filter(
    (slot) =>
      (mode !== "write" || slot.index !== 0) &&
      (mode !== "replay" || canReplayChenxi(slot.save)),
  );
  async function replay({ save, index, storage }: (typeof available)[number]) {
    if (!save) return;
    const replayChoice = await confirmReplayChenxi(app);
    if (replayChoice !== 0 && replayChoice !== 1) {
      title();
      return;
    }
    let options: ChenxiReplayOptions = {};
    if (replayChoice === 1) {
      const chosen = await configureNgPlus(app, save);
      if (!chosen) {
        title();
        return;
      }
      options = chosen;
    }
    try {
      const next = {
        ...restartChenxi(save, options),
        updatedAt: new Date().toISOString(),
      };
      writeSlot(storage, index, next);
      setMusic(boardMusic("chenxi"));
      await loadChenxi(next, "", {
        ...boardNavigation(),
        autoSave: (updated) => writeSlot(storage, index, updated),
      });
    } catch {
      notice(new Error("無法寫入存檔，請確認瀏覽器允許儲存網站資料。"));
    }
  }
  if (mode === "replay" && available.length === 1) {
    void replay(available[0]);
    return;
  }
  panel(
    heading,
    `${mode === "import" ? '<p id="import-name"></p>' : ""}
    <ul class="slot-list">${available
      .map(({ label, index, save }) => {
        const careerUrl = save && careerPortrait(save);
        return `<li><div class="slot-identity">${save && careerUrl ? portrait(save.gender, careerUrl) : ""}<div><strong>${label}</strong><p id="slot-${index}"></p></div></div><div class="actions">
        ${mode !== "load" || save ? button("use-" + index, mode === "load" ? "讀取" : mode === "write" ? "儲存" : mode === "replay" ? "重玩" : "匯入") : ""}
        ${mode === "load" && save ? button("export-" + index, "匯出") : ""}
      </div></li>`;
      })
      .join("")}</ul>
    <div class="actions">${button("cancel", "返回")}</div>`,
  );
  if (mode === "import" && pending)
    element("#import-name").textContent =
      `選擇要匯入「${pending.name}」的存檔格。`;
  action("cancel", () =>
    mode === "write" && pending ? board(pending) : title(),
  );
  for (const slot of available) {
    const { index, label, save, unreadable } = slot;
    element("#slot-" + index).textContent = save
      ? `${save.name}${save.stage === "chenxi" ? " · 晨曦市" : ""} · ${new Date(save.updatedAt).toLocaleString("zh-TW")}`
      : unreadable
        ? "無法讀取"
        : "空白";
    if (mode === "load" && !save) continue;
    action("use-" + index, () => {
      if (mode === "replay") return replay(slot);
      if (mode === "load" && save) {
        if (slot.storage === debugSlots && save.stage === "chenxi")
          startChenxiDebug(save);
        else board(save);
        return;
      }
      if (!pending) return;
      const current = readSlots()[index];
      if (
        (current.save || current.unreadable) &&
        !window.confirm(`確定覆蓋「${label}」？`)
      )
        return;
      try {
        const updated = { ...pending, updatedAt: new Date().toISOString() };
        writeSlot(slots, index, updated);
        board(
          updated,
          `已${mode === "import" ? "匯入至" : "儲存至"}${label}。`,
        );
      } catch {
        notice(new Error("無法寫入存檔，請確認瀏覽器允許儲存網站資料。"));
      }
    });
    if (mode === "load" && save)
      action("export-" + index, () => download(save));
  }
}

async function boot() {
  app.style.setProperty("--button-sheet", `url("${assets.button}")`);
  panel(
    "正在載入遊戲",
    `<progress aria-label="素材載入進度" value="0"></progress><p id="progress-text"></p>`,
  );
  const orientation = matchMedia("(orientation: portrait)").matches
    ? "portrait"
    : "landscape";
  try {
    await preloadOpening(orientation, (loaded, total) => {
      const progress = element<HTMLProgressElement>("progress");
      progress.max = total;
      progress.value = loaded;
      element("#progress-text").textContent = `素材 ${loaded} ／ ${total}`;
    });
    title();
  } catch (error) {
    panel("載入失敗", button("retry", "重新載入"));
    notice(error);
    action("retry", boot);
  }
}

void boot();
