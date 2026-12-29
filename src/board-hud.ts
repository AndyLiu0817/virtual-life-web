import { majors, universityYears } from "./data/majors";
import { universityYear, yearlySkillAvailable } from "./game/majors";
import {
  cityMinigameIds,
  cityMinigameNames,
} from "./data/chenxi-city-minigames";
import { closedDistrict } from "./game/map-card-state";
import { removeFailedCardImage } from "./battle-card-face";
import { mapCardBack } from "./map-card-face";
import { isMapCardId, mapCards } from "./data/map-cards";
import { jobArt } from "./chenxi-job-art";
import { chenxiMoney } from "./data/chenxi-story";
import { heroMaxHp } from "./game/chenxi-gear";
import { jobByName } from "./data/chenxi-jobs";
import {
  progress as chenxiProgress,
  progressLabel,
} from "./game/chenxi-progress";
import { activeQuestLines } from "./game/chenxi-quests";
import { chenxiTurnLimit } from "./game/chenxi-ngplus";
import { ngPlusHudNote } from "./chenxi-plus-view";
import { shadowIntent } from "./game/chenxi-rival";
import { isBoardStage } from "./data/school-board";
import { playEffect } from "./audio";
import { storyProgress } from "./game/main-story";
import { diceCount } from "./game/board";
import { clubs, isClubId } from "./game/clubs";
import { activeDeity, deities } from "./game/deities";
import { STAT_LABELS, type Stat } from "./game/opening";
import type { Save } from "./game/saves";
import { currentPartner } from "./data/love-partners";
import { portraitUrl } from "./love-art";
import "./board-hud.css";

const sprites = import.meta.glob<string>(
  [
    "../art/hud/avatar-{boy,girl}-{junior,high,uni}-*.webp",
    "../art/hud/deity-*.webp",
    "../art/hud/{intellect,morality,charm,fitness,dice-disabled-1,close-normal-1}.webp",
  ],
  { eager: true, import: "default", query: "?url" },
);
const sprite = (name: string) => sprites[`../art/hud/${name}.webp`];
const schools = {
  junior: { title: "國中", art: "junior", target: 200 },
  high: { title: "高中", art: "high", target: 350 },
  university: { title: "大學", art: "uni", target: 500 },
};
const stats: Stat[] = ["intellect", "morality", "charm", "fitness"];

const hudRing = '<span class="hud-ring" aria-hidden="true"></span>';

function avatar(size: 128 | 256, className: string) {
  return `<button class="hud-avatar ${className}" type="button" aria-label="玩家狀態與選單" aria-controls="hud-menu" aria-expanded="false">
    <img class="hud-hero" data-size="${size}" alt="">
    ${hudRing}
  </button>`;
}

// The overlapping dashes share a leading edge and taper toward the tail.
const hudFrame = (position: "desktop" | "mobile") =>
  `<svg class="hud-frame-light hud-frame-light-${position}" aria-hidden="true" focusable="false">${Array.from(
    { length: 12 },
    (_, index) =>
      `<rect pathLength="100" style="--trail-length:${(200 - index * 16) / 10}"></rect>`,
  ).join("")}</svg>`;

export const boardHudMarkup = (
  debug: boolean,
  debugLove = false,
  city = false,
  debugChenxi = false,
) => `<section class="board-controls" aria-label="玩家儀表板">
  ${hudFrame("desktop")}
  <div class="board-status" id="board-status">
    ${hudFrame("mobile")}
    <header class="hud-identity">
      ${avatar(256, "hud-avatar-desktop")}
      ${avatar(128, "hud-avatar-compact")}
      <div class="hud-person">
        <h1 tabindex="-1"></h1>
        <h2 id="character-name"></h2>
        <span class="hud-stage"></span>
        <span class="hud-date"></span>
      </div>
    </header>
    <dl class="hud-stats" aria-label="四維">
      ${stats
        .map(
          (key) => `<div class="hud-stat" data-stat="${key}">
        <img class="hud-stat-icon" src="${sprite(key)}" alt="">
        <dt>${STAT_LABELS[key]}</dt><dd><span class="hud-value"></span></dd>
        <div class="hud-meter" role="meter" aria-label="${STAT_LABELS[key]}" aria-valuemin="0"><span></span></div>
      </div>`,
        )
        .join("")}
    </dl>
    <div class="hud-secondary">
      <dl class="hud-summary">
        <div class="hud-cash"><dt>現金</dt><dd><span class="hud-value"></span></dd></div>
        <div class="hud-turn"><dt>回合</dt><dd></dd></div>
      </dl>
      <div class="hud-attached" hidden>
        <span class="hud-deity-head"><img alt=""></span><span class="hud-attached-detail"></span>
      </div>
      <button class="hud-collapse" type="button" aria-controls="board-status" aria-expanded="true"><span class="hud-clay">收合</span></button>
    </div>
    <span class="hud-major" hidden></span>
    ${city ? '<div class="chenxi-hud-details"><p class="chenxi-progress"></p><p class="chenxi-quests" hidden></p><p class="chenxi-shadow-intent" hidden></p><p class="hud-ngplus" hidden></p><div class="chenxi-hud-battle"><span id="chenxi-hp"></span><button type="button" id="battle-hand">戰鬥卡 0</button></div></div>' : ""}
  </div>
  <div class="hud-bottom">
    ${hudFrame("mobile")}
    ${avatar(256, "hud-avatar-mobile")}
    <div class="board-roll">
      ${city ? '<div class="city-roll-actions"><button id="map-armed" class="hud-clay" type="button" hidden></button><button id="map-hand" class="hud-clay" type="button">出牌<small>0</small></button>' : ""}
      <button id="roll" type="button" aria-label="擲骰">
        <img class="hud-die" src="${sprite("dice-disabled-1")}" alt="">
        ${hudRing}
        ${city ? '<span class="map-rest-label" hidden>休息一回合</span>' : ""}
      </button>
      ${city ? "</div>" : '<button id="sports-skill" type="button" class="hud-clay" hidden>體育系技能</button>'}
      <div class="hud-roll-result">
        <div class="dice" aria-label="骰子點數"></div>
        <span id="dice-total"></span>
      </div>
    </div>
    <div class="hud-menu-buttons">
      <button class="hud-clay hud-menu-button hud-menu-trigger" type="button" aria-controls="hud-menu" aria-expanded="false">選單</button>
    </div>
    <section id="hud-menu" class="hud-menu" aria-label="棋盤選單" hidden>
      <button class="hud-close" type="button" aria-label="關閉選單">
        <img src="${sprite("close-normal-1")}" alt="">
      </button>
      <p class="hud-love" hidden><img alt=""><span></span></p>
      <dl class="hud-badges hud-badges-drawer"></dl>
      ${city ? '<p class="hud-rival" hidden></p><span id="map-player-status" hidden></span>' : ""}
      <div class="actions">
        ${city ? '<button class="hud-clay" id="job-tree" type="button">轉職樹</button><button class="hud-clay" id="chenxi-quests" type="button">委託</button><button class="hud-clay" id="peek-hand" type="button" hidden>查看對手手牌</button><button class="hud-clay" id="chenxi-items" type="button">道具</button><button class="hud-clay" id="chenxi-stocks" type="button" hidden>股市</button><button class="hud-clay" id="chenxi-shadow-dossier" type="button" hidden>影的檔案</button><button class="hud-clay" id="battle-card-box" type="button">戰鬥卡匣</button><button class="hud-clay" id="chenxi-beast" type="button">靈獸</button>' : ""}
        ${
          debugChenxi
            ? [
                ["job", "跳到職業格"],
                ["buy", "跳到無主街區"],
                ["rival", "跳到對手街區"],
                ["rival-lot", "對手駐守靈獸"],
                ["districts", "示範：街區各狀態"],
                ["build", "跳到自己的街區"],
                ["metro", "跳到捷運"],
                ["stub", "跳到主線故事格"],
                ["battle", "平常戰"],
                ["card", "抽卡"],
                ["hand", "滿手牌"],
                ...cityMinigameIds.map((id) => [
                  `minigame-${id}`,
                  `小遊戲：${cityMinigameNames[id]}`,
                ]),
                ["beast-lv9", "主力靈獸 Lv9"],
                ["beast-lv19", "主力靈獸 Lv19"],
                ["beast-plus", "主力靈獸 ＋1 級"],
                ["10", "下一回提醒剩 10 回"],
                ["5", "下一回提醒剩 5 回"],
                ["0", "下一回結束第 60 回"],
                ["shadow-intro", "主線：影初登場"],
                ["awaken", "主線：立刻覺醒"],
                ["shadow-turn", "影：走一回合"],
                ["shadow-meet", "影：走到我這格"],
                ["shadow-invite", "影：邀請（場次 8）"],
                ["shadow-waver", "影：已被打贏 2 次"],
                ["shadow-rich", "影：現金 ＋100,000"],
                ["boss-start", "魔王：直接登場"],
                ["boss-ready", "魔王：條件全達成"],
                ["quest-board", "委託：打開看板"],
                ["quest-chain", "委託：完成父親任務鏈"],
                ["boss-retreat", "魔王：設為已撤退（3 回後再來）"],
                ["boss-turn", "魔王：快轉到第 59 回"],
                ["boss-weak0", "魔王：弱點設為 0"],
                ["boss-weak3", "魔王：弱點設為 3"],
                ["boss-capture", "魔王：收服判定必定成功"],
                ["boss-miss", "魔王：收服判定必定失敗"],
                ["boss-level", "魔王：我方等級 +5"],
                ["boss-cleared", "魔王：設為已過關（標題出現重玩）"],
              ]
                .map(
                  ([id, label]) =>
                    `<button class="hud-clay" data-chenxi-debug="${id}" type="button">${label}</button>`,
                )
                .join("")
            : ""
        }
        ${debugLove ? '<button class="hud-clay" id="debug-love" type="button">除錯：跳到愛情格</button>' : ""}
        <button class="hud-clay" id="overview" type="button" aria-pressed="false">看全圖</button>
        <button class="hud-clay" id="save" type="button">儲存到存檔格</button>
        <button class="hud-clay" id="board-gallery" type="button">記憶畫廊</button>
        <button class="hud-clay" id="board-collection" type="button">圖鑑</button>
        <button class="hud-clay" id="export" type="button">匯出存檔</button>
        <button class="hud-clay" id="board-audio" type="button" data-audio-action>音訊設定</button>
        <button class="hud-clay" id="home" type="button">回標題</button>
      </div>
    </section>
    ${debug ? '<label class="board-debug-option"><input id="scenery-anchors" type="checkbox"> 顯示前景物件錨點</label>' : ""}
    <p id="notice" role="status"></p>
  </div>
</section>`;

export function boardHud(
  root: HTMLElement,
  turns: number,
  openSettings: () => void,
) {
  const status = root.querySelector<HTMLElement>(".board-status")!;
  root.addEventListener("error", removeFailedCardImage, true);
  const collapseKey = "virtual-life-web.hud-collapsed";
  const toggle = status.querySelector<HTMLButtonElement>(".hud-collapse")!;
  const toggleLabel = toggle.querySelector("span")!;
  function setCollapsed(collapsed: boolean) {
    status.toggleAttribute("data-collapsed", collapsed);
    toggle.setAttribute("aria-expanded", String(!collapsed));
    toggleLabel.textContent = collapsed ? "展開" : "收合";
  }
  try {
    setCollapsed(localStorage.getItem(collapseKey) === "1");
  } catch {
    setCollapsed(false);
  }
  toggle.onclick = () => {
    const collapsed = !status.hasAttribute("data-collapsed");
    try {
      localStorage.setItem(collapseKey, collapsed ? "1" : "0");
      setCollapsed(collapsed);
    } catch {
      setCollapsed(false);
    }
  };
  const menu = root.querySelector<HTMLElement>("#hud-menu")!;
  const close = menu.querySelector<HTMLButtonElement>(".hud-close")!;
  const triggers = root.querySelectorAll<HTMLButtonElement>(
    "[aria-controls=hud-menu]",
  );
  const love = menu.querySelector<HTMLElement>(".hud-love")!;
  let opener: HTMLButtonElement | undefined;

  function closeMenu(restoreFocus = true) {
    if (menu.hidden) return;
    menu.hidden = true;
    triggers.forEach((trigger) =>
      trigger.setAttribute("aria-expanded", "false"),
    );
    if (restoreFocus) {
      const visibleOpener = opener?.getClientRects().length
        ? opener
        : root.querySelector<HTMLButtonElement>(".hud-menu-trigger");
      visibleOpener?.focus();
    }
  }

  triggers.forEach((trigger) => {
    trigger.onclick = () => {
      if (!menu.hidden) {
        closeMenu();
        return;
      }
      opener = trigger;
      menu.hidden = false;
      triggers.forEach((button) =>
        button.setAttribute("aria-expanded", "true"),
      );
      close.focus({ preventScroll: true });
    };
  });
  root.parentElement
    ?.querySelector(".board-map")
    ?.addEventListener("click", () => closeMenu());
  close.onclick = () => closeMenu();
  menu.querySelector<HTMLButtonElement>("#board-audio")!.onclick = openSettings;
  root.onkeydown = (event) => {
    if (event.key === "Escape" && !menu.hidden) {
      event.preventDefault();
      closeMenu();
    }
  };
  root.addEventListener("focusout", (event) => {
    if (
      !menu.hidden &&
      event.relatedTarget instanceof HTMLElement &&
      !menu.contains(event.relatedTarget) &&
      !event.relatedTarget.closest(".audio-settings") &&
      !event.relatedTarget.matches("[aria-controls=hud-menu]")
    )
      closeMenu(false);
  });

  let previous: { stats: Save["stats"]; cash: number } | undefined;
  const statRows = new Map(
    stats.map((key) => [
      key,
      status.querySelector<HTMLElement>(`[data-stat="${key}"]`)!,
    ]),
  );
  const cash = status.querySelector<HTMLElement>(".hud-cash")!;
  const turn = status.querySelector<HTMLElement>(".hud-turn dd")!;
  const turnGroup = turn.parentElement!;
  const summary = status.querySelector<HTMLElement>(".hud-summary")!;
  const person = status.querySelector<HTMLElement>(".hud-person")!;
  const portrait = matchMedia("(orientation: portrait)");
  function placeTurn() {
    (portrait.matches ? summary : person).append(turnGroup);
  }
  const mapHand = root.querySelector<HTMLButtonElement>("#map-hand");
  const menuActions = menu.querySelector(".actions")!;
  const menuTrigger = root.querySelector(".hud-menu-trigger")!;
  function placeMapHand() {
    if (!mapHand) return;
    mapHand.classList.toggle("hud-menu-button", !portrait.matches);
    if (portrait.matches) menuActions.prepend(mapHand);
    else menuTrigger.before(mapHand);
  }
  mapHand?.addEventListener("click", () => {
    if (portrait.matches) closeMenu();
  });
  placeTurn();
  placeMapHand();
  const badges = root.querySelectorAll<HTMLElement>(".hud-badges");
  const attached = status.querySelector<HTMLElement>(".hud-attached")!;
  const attachedHead = attached.querySelector<HTMLImageElement>("img")!;
  const attachedDetail = attached.querySelector<HTMLElement>(
    ".hud-attached-detail",
  )!;
  const avatars = root.querySelectorAll<HTMLElement>(".hud-avatar");
  const date = status.querySelector<HTMLElement>(".hud-date")!;
  const stageLabel = root.querySelector<HTMLElement>(".hud-stage")!;
  const name = root.querySelector<HTMLElement>("#character-name")!;
  const heading = root.querySelector<HTMLElement>(".hud-identity h1")!;

  function delta(element: HTMLElement, change: number) {
    if (!change) return;
    element.querySelector(".hud-delta")?.remove();
    const label = document.createElement("span");
    label.className = "hud-delta";
    label.dataset.negative = String(change < 0);
    label.setAttribute("aria-hidden", "true");
    label.textContent = `${change > 0 ? "+" : "−"}${Math.abs(change).toLocaleString("zh-TW")}`;
    element.append(label);
    label.addEventListener("animationend", () => label.remove(), {
      once: true,
    });
  }

  function update(save: Save) {
    const school = isBoardStage(save.stage)
      ? save.stage
      : save.education && isBoardStage(save.education)
        ? save.education
        : "junior";
    const city = save.stage === "chenxi";
    const { title, art, target } = city
      ? { ...schools.university, title: "晨曦市" }
      : schools[school];
    const deity = activeDeity(save);
    const partner = currentPartner(save.partner);
    love.hidden = !partner;
    if (partner) {
      love.querySelector("img")!.src = portraitUrl(partner.id);
      love.querySelector("span")!.textContent =
        `${partner.name} ・ ${save.dating ? "交往中" : "已認識"} ・ 愛情度 ${save.affection} ／ ${save.dating ? 99 : 60}`;
    }
    name.textContent = save.name;
    name.title = save.name;
    date.textContent = city
      ? ""
      : `生日 ${save.birthday.month}/${save.birthday.day}`;
    heading.textContent = `${title}棋盤`;
    const university = save.stage === "university";
    const year = universityYears[universityYear(save.turn) - 1];
    const majorLabel = status.querySelector<HTMLElement>(".hud-major")!;
    majorLabel.hidden = !university;
    const id = save.major;
    if (university) {
      const available =
        yearlySkillAvailable(save, "cs") ||
        yearlySkillAvailable(save, "sports");
      const yearly = id === "cs" || id === "sports";
      const skill =
        id === "cs"
          ? "重擲"
          : id === "sports"
            ? "指定骰子範圍"
            : id
              ? majors[id].skill
              : "";
      majorLabel.textContent = id
        ? `${majors[id].name}・${skill}${yearly ? (available ? "（本學年可用）" : "（本學年已用）") : ""}`
        : "未分系";
    }
    const sportsSkill = root.querySelector<HTMLButtonElement>("#sports-skill");
    if (sportsSkill) sportsSkill.hidden = !yearlySkillAvailable(save, "sports");
    // The junior grade is decorative. Each of its three labels spans five turns.
    stageLabel.textContent = city
      ? jobByName(save.chenxi.job).titles[save.chenxi.jobLevel - 1]
      : school === "junior"
        ? `${title} ${Math.min(3, Math.floor(save.turn / 5) + 1)} 年級`
        : school === "high"
          ? `${title} ${Math.min(3, Math.floor(save.turn / 8) + 1)} 年級`
          : title;
    const cityTurns = city ? chenxiTurnLimit(save) : turns;
    turn.textContent = city
      ? `第 ${Math.min(save.turn + 1, cityTurns)} ／ ${cityTurns} 回`
      : university
        ? `${year}・第 ${Math.min(save.turn + 1, turns)}／${turns} 回合`
        : `${Math.min(save.turn + 1, turns)} ／ ${turns}`;
    if (city) {
      const note = root.querySelector<HTMLElement>(".hud-ngplus");
      if (note) {
        const text = [
          ngPlusHudNote(save),
          save.chenxi.gameStreak ? `小遊戲連勝 ${save.chenxi.gameStreak}` : "",
        ]
          .filter(Boolean)
          .join("・");
        note.hidden = !text;
        note.textContent = text;
      }
      const { shadow, districts, economy } = save.chenxi;
      const rival = root.querySelector<HTMLElement>(".hud-rival")!;
      rival.hidden = !shadow.active;
      root.querySelector<HTMLButtonElement>("#chenxi-stocks")!.hidden =
        !save.chenxi.story.awakened;
      root.querySelector<HTMLButtonElement>("#chenxi-shadow-dossier")!.hidden =
        !shadow.active;
      const intent = root.querySelector<HTMLElement>(".chenxi-shadow-intent")!;
      const hint = shadowIntent(save);
      intent.hidden = !hint;
      intent.textContent = hint ? `影的意圖：${hint}` : "";
      const peek = root.querySelector<HTMLButtonElement>("#peek-hand");
      if (peek)
        peek.hidden = !(
          save.chenxi.job === "徵信偵探" && save.chenxi.story.awakened
        );
      if (shadow.active) {
        const count = (properties: Record<string, { owner: string }>) =>
          Object.values(properties).filter(({ owner }) => owner === "shadow")
            .length;
        const closed = Object.entries(districts).filter(
          ([tile, { owner }]) =>
            owner === "shadow" && closedDistrict(save, Number(tile)),
        ).length;
        const last = [...save.chenxi.mapCards.log]
          .reverse()
          .find(({ by }) => by === "shadow")?.id;
        const states = [
          shadow.frozen && "凍結中",
          closed > 0 && `停業街區 ${closed} 塊`,
          save.chenxi.mapCards.rentUp.player && "房租 ×2 待生效",
          last && isMapCardId(last) && `最近出牌：${mapCards[last].name}`,
        ].filter(Boolean);
        rival.innerHTML = `影：現金 ${chenxiMoney(shadow.cash)}・街區 ${count(districts)} 塊・駐守靈獸 ${count(economy.lots)} 隻<span class="hud-rival-cards">${mapCardBack()}影的地圖卡 ${shadow.mapHand.length} 張</span>${states.length ? `<span class="hud-rival-cards">${states.join("・")}</span>` : ""}`;
      }
      const play = root.querySelector<HTMLButtonElement>("#map-hand")!;
      const armed = root.querySelector<HTMLButtonElement>("#map-armed")!;
      const id = save.chenxi.mapCards.armed?.id;
      const handCount = save.chenxi.mapHand.length;
      const frozen = save.chenxi.mapCards.frozen;
      const roll = root.querySelector<HTMLButtonElement>("#roll")!;
      roll.toggleAttribute("data-frozen", frozen);
      roll.setAttribute("aria-label", frozen ? "休息一回合" : "擲骰");
      play.toggleAttribute("data-frozen", frozen);
      const freezeReason = "你被凍結了，這回合不能出牌";
      if (frozen) {
        play.title = freezeReason;
        play.setAttribute("aria-describedby", "map-player-status");
      } else {
        play.removeAttribute("title");
        play.removeAttribute("aria-describedby");
      }
      const playerStatus =
        root.querySelector<HTMLElement>("#map-player-status")!;
      playerStatus.textContent = [
        frozen && freezeReason,
        save.chenxi.mapCards.rentUp.shadow && "房租 ×2 待生效",
      ]
        .filter(Boolean)
        .join("・");
      playerStatus.hidden = !playerStatus.textContent;
      play.querySelector("small")!.textContent = String(handCount);
      play.setAttribute("aria-label", `出牌・地圖卡 ${handCount} 張`);
      armed.hidden = !id;
      armed.textContent = id
        ? `${mapCards[id].name} ${id === "swiftshoes" ? "＋3" : mapCards[id].short}（點此收回）`
        : "";
      const limit = heroMaxHp(save);
      root.querySelector("#chenxi-hp")!.textContent =
        `HP ${save.chenxi.hp ?? limit}／${limit}`;
      root.querySelector("#battle-hand")!.textContent =
        `戰鬥卡 ${save.chenxi.hand.length}（卡匣 ${save.chenxi.cardBox.length}）`;
      const line = root.querySelector<HTMLElement>(".chenxi-progress")!;
      line.textContent = [
        ...chenxiProgress(save).map((condition) =>
          progressLabel(condition, save),
        ),
        ...(save.chenxi.debt
          ? [`負債 ${save.chenxi.debt.toLocaleString("zh-TW")} 元`]
          : []),
      ].join("　");
      const quests = root.querySelector<HTMLElement>(".chenxi-quests")!;
      const questLines = activeQuestLines(save);
      quests.hidden = !questLines.length;
      quests.textContent = questLines.length
        ? `委託　${questLines.join("　")}`
        : "";
    }
    avatars.forEach((element) => {
      const hero = element.querySelector<HTMLImageElement>(".hud-hero")!;
      const size = hero.dataset.size === "128" ? 128 : 256;
      const career = city
        ? jobArt(save.chenxi.job, save.gender, "portrait", size)
        : undefined;
      const url = career?.url ?? sprite(`avatar-${save.gender}-${art}-${size}`);
      element.toggleAttribute("data-job-art", career?.fallback === false);
      if (hero.getAttribute("src") !== url) hero.src = url;
    });

    for (const [key, row] of statRows) {
      const value = save.stats[key];
      const meter = row.querySelector<HTMLElement>(".hud-meter")!;
      const fill = meter.firstElementChild as HTMLElement;
      row.querySelector(".hud-value")!.textContent = String(value);
      meter.setAttribute("aria-valuemax", String(target));
      meter.setAttribute("aria-valuenow", String(Math.min(value, target)));
      meter.setAttribute("aria-valuetext", `${value} ／ ${target}`);
      meter.dataset.over = String(value > target);
      fill.style.transform = `translateX(${100 * (Math.min(value / target, 1) - 1)}%)`;
      const change = previous ? value - previous.stats[key] : 0;
      if (change) {
        delta(row, change);
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
          row
            .querySelector(".hud-stat-icon")!
            .animate(
              [
                { transform: "scale(1)" },
                { transform: "scale(1.27)" },
                { transform: "scale(1)" },
              ],
              { duration: 380, easing: "ease-out" },
            );
        }
      }
    }
    cash.querySelector(".hud-value")!.textContent =
      `${save.cash.toLocaleString("zh-TW")} 元`;
    if (previous) {
      const old = previous;
      const changes = [
        save.cash - previous.cash,
        ...Array.from(
          statRows.keys(),
          (key) => save.stats[key] - old.stats[key],
        ),
      ];
      delta(city ? cash.querySelector("dd")! : cash, changes[0]);
      if (changes.some((change) => change > 0)) playEffect("gain");
      if (changes.some((change) => change < 0)) playEffect("loss");
    }
    previous = { stats: { ...save.stats }, cash: save.cash };

    const clubId = save.clubHistory.find(
      ({ stage }) => stage === save.stage,
    )?.clubId;
    const club = clubId && isClubId(clubId) ? clubs[clubId].name : "";
    const progress = storyProgress(save.storyFragments);
    const head = deity ? sprite(`deity-${deity.id}`) : "";
    const deityLabel = deity
      ? `${deities[deity.id].name}・${deity.remainingTurns} 回合`
      : "";
    attached.hidden = !deity;
    if (deity) {
      attachedHead.src = head;
      attachedDetail.textContent = deityLabel;
    }
    const schoolFields = [
      ["骰子顆數", `${diceCount(save)} 顆`, true],
      ["水星逆行", `${save.retrogradeTurns} 回合`, save.retrogradeTurns > 0],
      ["否極泰來", `${save.turnaroundTurns} 回合`, save.turnaroundTurns > 0],
      ["主線故事", `${progress.count}／${progress.total}`, false],
      ["附身神祇", deityLabel || "—", Boolean(deity)],
      ["社團", club || "—", Boolean(club)],
      ["人生經驗", String(save.experience), save.experience > 0],
      ["收集卡", `${save.cards.length} 張`, save.cards.length > 0],
    ] as const;
    const fields = city
      ? ([
          ["骰子顆數", "2 顆", true],
          ["收集卡（紀念）", `${save.cards.length} 張`, true],
        ] as const)
      : schoolFields;
    const markup = fields
      .map(
        ([label, value, active]) =>
          `<div data-active="${active}"${label === "附身神祇" && deity ? ' class="hud-deity"' : ""}>
        ${label === "附身神祇" && deity ? `<span class="hud-deity-head"><img src="${head}" alt=""></span>` : ""}
        <dt>${label}</dt><dd>${value}</dd>
      </div>`,
      )
      .join("");
    badges.forEach((list) => (list.innerHTML = markup));
  }

  return {
    update,
    closeMenu,
    reorient() {
      placeTurn();
      placeMapHand();
      if (opener && !opener.getClientRects().length) closeMenu();
    },
  };
}
