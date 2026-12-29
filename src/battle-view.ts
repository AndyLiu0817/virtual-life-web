import { shadowTransition } from "./game/battle";
import {
  battlePause,
  nextBattleSpeed,
  playbackControls,
} from "./battle-playback";
import shadowStand from "../art/battle/ying/ying_battle_stand_facing_right.webp";
import playCardIcon from "../art/ui/play-card-icon.webp";
import { gradeBadge } from "./card-grade-view";
import { mapCardFace } from "./map-card-face";
import { drawnCard, drawnCardName, type CardDraw } from "./game/card-draw";
import { beastLabel } from "./game/beast-party";
import { shadowActionFrames, shadowBeastSprite } from "./shadow-beast-art";
import { showPartyGrowth } from "./beast-evolution";
import { shopItems } from "./data/chenxi-economy";
import { battleItemIds } from "./game/chenxi-items";
import { cityChoice } from "./chenxi-tiles/dialog";
import { itemIcon } from "./chenxi-tiles/gear-icon";
import { jobArt, preloadJobArt } from "./chenxi-job-art";
import { beastSprite, spriteMarkup, spriteSizing } from "./battle-art";
import { openAudioDialog, playEffect } from "./audio";
import { battleCards, type CardId } from "./data/battle-cards";
import {
  beasts,
  beastStats,
  elementColors,
  starters,
  type BeastId,
  type Element,
} from "./data/beasts";
import type {
  Battle,
  BattleAction,
  BattleHealth,
  settleBattle,
} from "./game/battle";
import {
  actionFrames,
  enableActionFrames,
  roundAnimation,
  type Impact,
  type Actor,
  type Pose,
} from "./battle-animation";
import {
  bestSelection,
  hasPlayableCard,
  evaluateSelection,
  normalCardRestrictions,
} from "./game/battle-hand";
import {
  cardFace,
  cardRim,
  removeFailedCardImage,
  shortEffects,
} from "./battle-card-face";
import { battleSpeed, battleTimerEnabled } from "./battle-settings";
import "./battle-view.css";
import "./battle-motion.css";
import {
  battleFx,
  playDodge,
  playElementHit,
  playHeal,
  playSpecialEffect,
  playCenterSpecial,
  playVictory,
} from "./battle-fx";

const color = (element?: Element) =>
  element ? elementColors[element] : "#667180";
const icon = (element?: Element) =>
  `<span class="battle-icon${element ? "" : " battle-thug"}" aria-hidden="true" style="--element:${color(element)}"></span>`;
const button = (label: string, value: string, disabled = false) =>
  `<button type="button" data-battle-action="${value}" ${disabled ? "disabled" : ""}>${label}</button>`;

function modal(parent: HTMLElement, label: string, required = false) {
  const dialog = document.createElement("dialog");
  dialog.className = "battle-view";
  dialog.setAttribute("aria-label", label);
  dialog.addEventListener("error", removeFailedCardImage, true);
  if (required)
    dialog.addEventListener("cancel", (event) => event.preventDefault());
  parent.append(dialog);
  return dialog;
}

export function chooseBeast(parent: HTMLElement) {
  const dialog = modal(parent, "選擇你的靈獸", true);
  dialog.innerHTML = `<main class="battle-panel"><h2>選擇你的靈獸</h2><div class="battle-starters">${starters
    .map((id) => {
      const beast = beasts[id];
      const sprite = beastSprite(beast.names[0])!;
      return `<button type="button" value="${id}">
      <span class="battle-starter-art"><span ${spriteSizing(sprite)}>${spriteMarkup(sprite, "ally")}</span></span>
      <span class="battle-starter-copy"><strong>${beast.names[0]}・${beast.element}</strong>
      <span>${beast.role}</span>
      <span>Lv1・HP ${beast.hp}・攻 ${beast.attack}・防 ${beast.defense}・速 ${beast.speed}</span>
      <span>${beast.basic.name}／${beast.skill.name}</span></span></button>`;
    })
    .join("")}</div></main>`;
  return new Promise<BeastId>((resolve) => {
    for (const option of dialog.querySelectorAll("button"))
      option.onclick = () => {
        dialog.close();
        dialog.remove();
        resolve(option.value as BeastId);
      };
    openAudioDialog(dialog);
  });
}

export function cardSummary(id: CardId) {
  const card = battleCards[id];
  return `<strong style="--element:${color(card.element)}" class="map-title-row">${card.name}・${card.element}${gradeBadge(card.grade)}</strong><span>${card.description}</span>`;
}

export function showCardDraw(parent: HTMLElement, draw: CardDraw) {
  const label = draw.kind === "battle" ? "抽到戰鬥卡" : "抽到地圖卡";
  const dialog = modal(parent, label);
  const card = drawnCard(draw);
  const face =
    draw.kind === "battle"
      ? `<div class="battle-drawn-card battle-card-face map-card map-card-large" data-category="戰鬥" data-grade="${card.grade}" data-card-id="${draw.id}" data-element="${battleCards[draw.id].element}" style="--card-rim:${cardRim[battleCards[draw.id].element]}">${cardFace(draw.id)}</div><p>${card.description}</p>`
      : mapCardFace(draw.id, true);
  dialog.innerHTML = `<main class="battle-panel"><h2>${label}</h2>${face}<p>獲得${drawnCardName(draw)}</p><form method="dialog"><button autofocus>確定</button></form></main>`;
  playEffect("card_draw");
  return new Promise<void>((resolve) => {
    dialog.addEventListener(
      "close",
      () => {
        dialog.remove();
        resolve();
      },
      { once: true },
    );
    openAudioDialog(dialog);
  });
}

const hpBar = (label: string, hp: number, max: number) =>
  `<div class="battle-hp"><span aria-hidden="true">HP</span><div class="battle-hp-track">
    <progress aria-label="${label} HP" value="${hp}" max="${max}"></progress>
    <strong>${hp}／${max}</strong></div></div>`;

type Settlement = ReturnType<typeof settleBattle>;
type SettleBattle = () => Settlement | Promise<Settlement>;
const outcomes = { win: "戰鬥勝利", loss: "戰鬥落敗", escape: "成功撤退" };
const number = new Intl.NumberFormat("zh-TW", { maximumFractionDigits: 2 });

function resultRows(battle: Battle, result: Settlement) {
  const { cash, xp, bonus, penalty, drops, companionXp, levelUps, save } =
    result;
  const rows = [
    ["回合", String(battle.round)],
    ["結束時 HP", `${save.chenxi.hp}／${battle.hero.hp}`],
  ];
  if (cash || penalty)
    rows.push([
      "現金",
      `${cash ? "+" : "−"}${number.format(cash || penalty)} 元`,
    ]);
  if (bonus) rows.push(["出場獎金", `+${number.format(bonus)} 元`]);
  if (xp) rows.push(["靈獸經驗", `+${xp}`]);
  if (companionXp) rows.push(["隊員經驗", `各 +${companionXp}`]);
  for (const { beast } of levelUps)
    rows.push(["靈獸升級", `${beastLabel(save, beast)} 升到 Lv${beast.level}`]);
  for (const drop of drops)
    rows.push([
      drop.kind === "battle" ? "獲得戰鬥卡" : "獲得道具卡",
      drawnCardName(drop),
    ]);
  if (battle.outcome === "win" && !battle.enemy.species)
    rows.push([
      "追獵者弱點",
      `掌握一個弱點<span class="battle-fraction">（${save.chenxi.weaknesses}／3）</span>`,
    ]);
  return rows
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`)
    .join("");
}

export function playBattle(
  parent: HTMLElement,
  battle: Battle,
  automatic: boolean,
  settle: SettleBattle,
) {
  const { gender, chenxi } = battle.save;
  const art = jobArt(chenxi.job, gender, "stand");
  if (art.fallback) return renderBattle(parent, battle, automatic, settle, art);
  return preloadJobArt(chenxi.job, gender, "stand").then(() =>
    renderBattle(
      parent,
      battle,
      automatic,
      settle,
      jobArt(chenxi.job, gender, "stand"),
    ),
  );
}

function renderBattle(
  parent: HTMLElement,
  battle: Battle,
  automatic: boolean,
  settle: SettleBattle,
  heroArt: ReturnType<typeof jobArt>,
) {
  const ally = battle.ally;
  const allySprite = ally && beastSprite(ally.name);
  const hunterArsenal: Record<string, string> = {
    黑幫手下甲: "裂稜",
    黑幫手下乙: "障幕",
    黑幫手下丙: "閃稜",
    影: battle.enemy.species
      ? beastStats(battle.enemy.species, battle.enemy.level).name
      : "閃稜",
  };
  const enemySprite = beastSprite(
    hunterArsenal[battle.enemy.name] ?? battle.enemy.name,
  );
  const heroFrames = heroArt.fallback ? actionFrames(battle.save.gender) : "";
  const allyFrames = allySprite ? actionFrames(allySprite.name) : "";
  const enemyName = enemySprite?.name ?? battle.enemy.name;
  const owner = enemyName === battle.enemy.name ? "" : battle.enemy.name;
  const shadowArt = owner === "影" ? shadowBeastSprite(enemyName) : undefined;
  const enemyFrames = shadowArt
    ? shadowActionFrames(enemyName)
    : enemySprite
      ? actionFrames(enemyName)
      : "";
  const opponentLabel = owner ? `${enemyName}・${owner}` : enemyName;
  function enemyHud({ enemyHp, ownerHp }: BattleHealth) {
    const { enemy } = battle;
    if (!enemy.owner || ownerHp === undefined)
      return `<hgroup><h2>${enemyName}</h2>${owner ? `<p class="battle-owner">${owner}</p>` : ""}</hgroup>${hpBar("對手", enemyHp, battle.enemyMaxHp)}`;
    const row = (name: string, hp: number, max: number, active: boolean) =>
      `<div class="battle-target" ${!hp ? "data-down" : active ? 'aria-current="true"' : ""}>
        <span>${name}</span>${hpBar(name, hp, max)}
        ${!hp ? "<small>已倒下</small>" : ""}
      </div>`;
    return `<hgroup class="battle-duel">
      ${row(`影的靈獸・${enemyName}（${enemy.element}）`, enemyHp, battle.enemyMaxHp, true)}
      ${row(enemy.owner.name, ownerHp, enemy.owner.hp, !enemyHp)}
    </hgroup>`;
  }
  const dialog = modal(parent, opponentLabel, true);
  dialog.classList.add("battle-session");
  let speed = battleSpeed();
  dialog.dataset.battleSpeed = String(speed);
  let playback: AbortController | undefined;
  const selected = new Set<number>();

  let roundLog: string[] = [];
  let result: Settlement | undefined;
  let showResult = false;
  let cues: { className: string; text: string }[] = [];
  let animating = false;
  let fx: ReturnType<typeof battleFx.begin> | undefined;
  type Effect = ReturnType<typeof playHeal>;
  const effects = new Set<NonNullable<Effect>>();
  function trackEffect(effect: Effect) {
    for (const existing of effects)
      if (!existing.active) effects.delete(existing);
    if (effect) effects.add(effect);
    return effect;
  }
  function clearEffects() {
    fx?.clear();
    fx = undefined;
    for (const effect of effects) effect.stop();
    effects.clear();
  }
  dialog.addEventListener(
    "close",
    () => {
      playback?.abort();
      clearEffects();
    },
    { once: true },
  );
  if (!automatic) void battleFx.preload();
  let displayedHealth: BattleHealth = battle;
  let recentCard: number | undefined;
  const timed = !automatic && battleTimerEnabled();
  const roundLimit = 36_000;
  let timeLeft = roundLimit;
  let clockStarted: number | undefined;
  let clockTimer: number | undefined;
  let itemChoice: AbortController | undefined;
  let cueTimer: number | undefined;

  function remaining() {
    const elapsed =
      clockStarted === undefined ? 0 : performance.now() - clockStarted;
    return Math.max(0, timeLeft - elapsed);
  }

  const seconds = (ms: number) => Math.ceil(ms / 1000);
  const formatTime = (ms: number) => String(seconds(ms)).padStart(2, "0");

  return new Promise<void>((resolve) => {
    function pauseClock() {
      timeLeft = remaining();
      clockStarted = undefined;
      window.clearTimeout(clockTimer);
    }

    function tickClock() {
      if (document.hidden) {
        pauseClock();
        return;
      }
      const left = remaining();
      const timer = dialog.querySelector(".battle-timer");
      if (timer) {
        timer.textContent = formatTime(left);
        timer.toggleAttribute("data-urgent", seconds(left) <= 5);
      }
      if (left <= 0) {
        itemChoice?.abort();
        submit(
          { kind: "cards", indices: bestSelection(battle.hand) },
          "play",
          true,
        );
      } else {
        clockTimer = window.setTimeout(
          tickClock,
          Math.ceil(left - (seconds(left) - 1) * 1000),
        );
      }
    }

    function resumeClock() {
      if (
        !timed ||
        document.hidden ||
        animating ||
        battle.outcome ||
        clockStarted !== undefined
      )
        return;
      clockStarted = performance.now();
      tickClock();
    }

    function syncVisibility() {
      if (document.hidden) pauseClock();
      else resumeClock();
    }

    function render(focus?: string) {
      const { enemy, special, outcome, round } = battle;
      const hand = automatic ? [] : battle.hand;
      const indices = [...selected];
      const selection = evaluateSelection(hand, indices);
      const playable = hasPlayableCard(hand);
      const locked = animating || !!outcome;
      const appeared = outcome && !animating && !cues.length;
      const specialReady = selection.kind === "special";
      const chainReady = selection.kind === "chain";
      const twoCardChain = chainReady && indices.length === 2;
      const element = "element" in selection ? selection.element : undefined;
      const comboTitle = specialReady
        ? `必殺・${special.name}`
        : chainReady
          ? `靈能連鎖・${element}`
          : selection.kind === "wild-alone"
            ? selection.reason
            : "組合提示";
      const specialLabel = `必殺・<wbr><span class="battle-move-name">${special.name}</span>`;
      const cardReasons = hand.map(({ id }, index) => {
        const restriction = normalCardRestrictions[id];
        if (restriction || selected.has(index)) return restriction ?? "";
        const candidate = evaluateSelection(hand, [...indices, index]);
        return candidate.kind === "invalid" ? candidate.reason : "";
      });
      const blockedReason =
        indices.length && selection.kind !== "wild-alone"
          ? cardReasons.find(
              (reason, index) =>
                reason && !normalCardRestrictions[hand[index].id],
            )
          : undefined;
      const comboDetail = specialReady
        ? special.description
        : twoCardChain
          ? selection.cards.every(
              ({ id }) => battleCards[id].element === element,
            )
            ? "再 1 張可必殺"
            : "已達成連鎖"
          : indices.length
            ? ""
            : "選 1～3 張卡";
      const comboColor = element ? `style="--element:${color(element)}"` : "";
      const countdown = remaining();
      const lastResonance = roundLog.reduce(
        (last, line, index) => (line.includes("・共鳴 ×") ? index : last),
        -1,
      );
      fx?.clear();
      fx = undefined;
      const ongoing = showResult
        ? []
        : [...effects].filter((effect) => effect.active);
      if (showResult) clearEffects();
      dialog.innerHTML = `<main class="battle-play">
        <header class="battle-hud">
          <div class="battle-enemy">${enemyHud(displayedHealth)}</div>
          ${timed ? `<span class="battle-timer" role="timer" aria-label="回合倒數" ${seconds(countdown) <= 5 ? "data-urgent" : ""}>${formatTime(countdown)}</span>` : ""}
          <div class="battle-side"><h2></h2>${hpBar("主角", displayedHealth.hp, battle.hero.hp)}</div>
        </header>
        <section class="battle-arena" aria-label="擂台">
          <div class="battle-stage">
            ${owner === "影" ? `<div class="battle-actor battle-shadow-owner" aria-label="影"><div class="battle-actor-visual"><img src="${shadowStand}" alt="影"></div><div class="battle-hits"></div></div>` : ""}
            <div class="battle-actor battle-opponent" ${enemy.owner && !displayedHealth.enemyHp ? "data-down" : ""} aria-label="${opponentLabel}" ${owner === "影" ? 'data-owner="影"' : ""} ${enemySprite ? spriteSizing(enemySprite) : ""}>
              <div class="battle-actor-visual">${enemySprite ? spriteMarkup(enemySprite, "opponent", enemyFrames, shadowArt) : icon(enemy.element)}</div>
              <small>${enemyName}</small><div class="battle-hits"></div>
            </div>
            ${ally ? `<div class="battle-actor battle-ally" ${allySprite ? spriteSizing(allySprite) : ""}><div class="battle-actor-visual">${allySprite ? spriteMarkup(allySprite, "ally", allyFrames) : icon(ally.element)}</div><small>${ally.name}</small><strong data-assist>${ally.name} 助攻</strong></div>` : ""}
            <div class="battle-actor battle-hero"${heroArt.fallback ? "" : " data-job-art"}><div class="battle-actor-visual"><img class="battle-hero-stand" src="${heroArt.url}" alt="">${heroFrames}</div><div class="battle-hits"></div></div>
          </div>
          <div class="battle-spotlight" aria-live="polite">
            ${appeared && !showResult ? `<h2 class="battle-outcome">${outcomes[outcome]}</h2>` : ""}
            ${!animating && cues.length ? `<div class="battle-cue">${cues.map(({ className, text }) => `<span class="${className}">${text}</span>`).join("")}</div>` : ""}
          </div>
          ${
            showResult && result && outcome
              ? `<section class="battle-result" role="region" aria-label="${outcomes[outcome]}結算">
            <h2 class="battle-outcome">${outcomes[outcome]}</h2><h3>戰鬥結算</h3>
            <dl>${resultRows(battle, result)}</dl>${button("確定", "confirm")}
          </section>`
              : ""
          }
          <div class="battle-log" role="status">${roundLog.map((line, index) => `<div ${index === lastResonance ? "data-resonance" : ""}>${line}</div>`).join("")}</div>
        </section>
        ${
          showResult || automatic || (!playable && !playback)
            ? ""
            : `<section class="battle-controls" aria-label="戰鬥操作">
          <section aria-label="手牌" class="battle-deck">
            ${specialReady ? '<span class="battle-card-hint" role="status">已選滿 3 張</span>' : ""}
            <div class="battle-hand">${hand
              .map(({ id }, index) => {
                const card = battleCards[id];
                const pressed = selected.has(index);
                const reason = cardReasons[index];
                const hint = reason || card.description;
                const slot = index % 4;
                return `<div class="battle-card-slot">
                ${!specialReady && pressed && recentCard === index ? `<span class="battle-card-hint" data-row="${Math.floor(index / 4)}" data-column="${slot}">${hint}</span>` : ""}
                <button class="battle-card-face map-card" data-category="戰鬥" data-grade="${card.grade}" type="button" data-battle-action="card-${index}" aria-label="${card.name}・${card.element}・${card.grade}・${shortEffects[id]}" aria-description="${hint}" title="${hint}" aria-pressed="${pressed}" ${locked || reason ? "disabled" : ""} data-element="${card.element}" data-card-id="${id}" style="--card-rim:${cardRim[card.element]}">
                  ${cardFace(id, pressed)}
                </button></div>`;
              })
              .join("")}</div>
          </section>
          <div class="battle-actions">
            ${playbackControls(speed, !!playback)}
            <button type="button" data-battle-action="play" ${specialReady ? `data-special ${comboColor} aria-label="${comboTitle}"` : ""} ${locked || !("cards" in selection) ? "disabled" : ""}>${specialReady ? `<span class="battle-move-label">${specialLabel}</span>` : `<img class="battle-card-play-icon" src="${playCardIcon}" alt="">出牌`}</button>
            <div class="battle-combat-stats" aria-label="目前攻擊力與防禦力"><span>攻擊力：${number.format(battle.currentAttack)}</span><span>防禦力：${number.format(battle.currentDefense)}</span></div>
            <div class="battle-combo" aria-live="polite" aria-atomic="true" ${twoCardChain ? "data-chain" : ""} ${comboColor}><strong class="${specialReady ? "battle-move-label" : selection.kind === "wild-alone" ? "battle-wild-hint" : ""}">${specialReady ? specialLabel : comboTitle}</strong>${comboDetail ? `<span class="${specialReady ? "" : "battle-combo-phrase"}">${comboDetail}</span>` : ""}${!specialReady && !twoCardChain && blockedReason ? `<span class="battle-combo-phrase">${blockedReason}</span>` : ""}</div>
            ${
              battle.items
                ? `<div class="battle-utility">${button("道具", "items", locked)}${button("自動結束", "auto", locked)}</div>`
                : button("自動結束", "auto", locked)
            }
          </div>
        </section>`
        }
      </main>`;
      dialog.querySelector(".battle-side h2")!.textContent = battle.save.name;
      dialog.dataset.round = String(round);
      enableActionFrames(dialog);
      const stage = dialog.querySelector(".battle-stage");
      if (stage) for (const effect of ongoing) stage.append(effect.root);
      if (appeared && outcome === "win" && !showResult)
        trackEffect(playVictory(dialog.querySelector(".battle-hero")!));
      const focusTarget = dialog.querySelector<HTMLButtonElement>(
        `[data-battle-action="${focus}"]:not(:disabled)`,
      );
      (
        focusTarget ??
        dialog.querySelector<HTMLButtonElement>(
          '[data-battle-action^="card-"]:not(:disabled)',
        )
      )?.focus({ preventScroll: true });
    }

    async function animateRound(
      focus: string,
      start: number,
      before: BattleHealth,
      glow?: Element,
    ) {
      const steps = roundAnimation(
        roundLog,
        (index) => battle.healthLog.get(start + index),
        battle.enemy.name,
        ally ? `${ally.name}・${ally.skill.name}` : undefined,
        (index) => battle.cardElements.get(start + index),
      );
      if (!steps.length) {
        finishRound(focus);
        return;
      }
      window.clearTimeout(cueTimer);
      animating = true;
      const motion = new AbortController();
      playback = motion;
      dialog.setAttribute("data-playing", "");
      const resolvedLog = roundLog;
      roundLog = [];
      displayedHealth = before;
      render();
      const beast = dialog.querySelector<HTMLElement>(".battle-opponent")!;
      const shadow = dialog.querySelector<HTMLElement>(".battle-shadow-owner");
      const actors = {
        hero: dialog.querySelector<HTMLElement>(".battle-hero")!,
        opponent: shadow && !before.enemyHp ? shadow : beast,
        ally: dialog.querySelector<HTMLElement>(".battle-ally"),
      };
      const pause = (ms: number) => battlePause(ms, speed, motion.signal);
      const pose = (actor: Actor, frame: Pose) => {
        actors[actor]!.dataset.pose = frame;
      };
      const heroBar = dialog.querySelector<HTMLProgressElement>(
        ".battle-side progress",
      )!;
      const enemyHudElement =
        dialog.querySelector<HTMLElement>(".battle-enemy")!;
      const updateBar = (bar: HTMLProgressElement, value: number) => {
        bar.value = value;
        bar.nextElementSibling!.textContent = `${value}／${bar.max}`;
      };
      const updateHealth = (health: BattleHealth) => {
        displayedHealth = health;
        updateBar(heroBar, health.hp);
        if (battle.enemy.owner) enemyHudElement.innerHTML = enemyHud(health);
        else
          updateBar(enemyHudElement.querySelector("progress")!, health.enemyHp);
      };
      const showNumber = (
        actor: "hero" | "opponent",
        hit: Impact,
        recovery = false,
      ) => {
        const number = document.createElement("span");
        number.className = recovery
          ? "battle-hit battle-recovery"
          : "battle-hit";
        number.textContent = hit.number;
        number.title = hit.text;
        number.setAttribute("aria-label", hit.text);
        actors[actor].querySelector(".battle-hits")!.replaceChildren(number);
      };
      const impact = (actor: "hero" | "opponent", hit: Impact) => {
        pose(actor, "hit");
        showNumber(actor, hit);
        if (hit.health) updateHealth(hit.health);
      };
      const spotlight = dialog.querySelector<HTMLElement>(".battle-spotlight")!;
      const reset = () => {
        spotlight.replaceChildren();
        fx?.clear();
        fx = undefined;
        for (const actor of Object.values(actors)) {
          if (actor) {
            delete actor.dataset.pose;
            delete actor.dataset.glow;
          }
          actor?.querySelector(".battle-hits")?.replaceChildren();
        }
      };

      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      round: for (const step of steps) {
        if (motion.signal.aborted || !dialog.open) break;
        if (!("actor" in step)) {
          const gained = step.health.hp - displayedHealth.hp;
          updateHealth(step.health);
          if (step.text === shadowTransition && shadow) {
            beast.dataset.down = "";
            actors.opponent = shadow;
            const cue = document.createElement("div");
            cue.className = "battle-cue battle-transition";
            cue.textContent = step.text;
            dialog.querySelector(".battle-spotlight")!.append(cue);
            await pause(1500);
            cue.remove();
          }
          if (gained > 0) {
            showNumber(
              "hero",
              { text: `${step.text} +${gained}`, number: `+${gained}` },
              true,
            );
            const heal = trackEffect(playHeal(actors.hero));
            await pause(heal && !reduced ? 1200 : 220);
            reset();
          }
          continue;
        }
        const { actor, hits, reflected } = step;
        const target = actor === "opponent" ? "hero" : "opponent";
        const special = step.move === battle.special.name;
        const element = step.element ?? (step.move ? glow : undefined);
        if (step.move) {
          const cue = document.createElement("div");
          cue.className = "battle-cue";
          const label = document.createElement("span");
          if (special) label.className = "battle-special-cue";
          else if (step.move.startsWith("靈能連鎖・"))
            label.className = "battle-chain";
          label.textContent = step.move;
          cue.append(label);
          spotlight.replaceChildren(cue);
        }
        pose(actor, "charge");
        if (element) {
          actors.hero.style.setProperty("--element", color(element));
          actors.hero.dataset.glow = "";
        }
        if (special && glow && !reduced)
          trackEffect(playSpecialEffect(actors.hero, actors.opponent, glow));
        if (
          step.skill &&
          actor !== "hero" &&
          (actor === "ally" || battle.enemy.species)
        ) {
          fx = battleFx.begin({
            skill: step.skill,
            side: actor,
            caster: actors[actor]!,
            target: actors[target],
            level:
              actor === "ally"
                ? battle.save.chenxi.beast!.level
                : battle.enemy.level,
            owner: actor === "opponent" ? owner : undefined,
            subtitle: actor === "ally" ? `${ally!.name} 助攻` : owner,
          });
        }
        if (special && glow)
          await playCenterSpecial(
            dialog.querySelector(".battle-arena")!,
            battle,
            speed,
            motion.signal,
          );
        else await pause(290);
        if (motion.signal.aborted || !dialog.open) break;
        pose(actor, "attack");
        if (!hits.length) {
          const direction =
            actors.hero.getBoundingClientRect().left <
            actors.opponent.getBoundingClientRect().left
              ? -1
              : 1;
          trackEffect(playDodge(actors.hero, direction));
          await pause(reduced ? 300 : 800);
        }
        for (const [index, hit] of hits.entries()) {
          impact(target, hit);
          if (index === 0) {
            fx?.strike();
            if (element) {
              if (special && reduced)
                trackEffect(
                  playSpecialEffect(actors.hero, actors.opponent, element),
                );
              trackEffect(playElementHit(actors[target], element));
            }
          }
          await pause((reflected ? 210 : 270) / hits.length);
          if (motion.signal.aborted || !dialog.open) break round;
          if (index < hits.length - 1) {
            reset();
            await pause(45);
            if (motion.signal.aborted || !dialog.open) break round;
            pose(actor, "attack");
          }
        }
        if (reflected) {
          impact("opponent", reflected);
          await pause(120);
        }
        reset();
        await pause(90);
      }
      playback = undefined;
      dialog.removeAttribute("data-playing");
      if (motion.signal.aborted) {
        reset();
        clearEffects();
        updateHealth(battle);
        const skip = dialog.querySelector<HTMLButtonElement>(
          '[data-playback="skip"]',
        );
        if (skip) skip.disabled = true;
      }
      if (!dialog.open) return;
      roundLog = resolvedLog;
      animating = false;
      finishRound(focus, true);
    }

    async function finishRound(focus?: string, animated = false) {
      window.clearTimeout(cueTimer);
      if (battle.outcome && !result) {
        const settlement = settle();
        if (settlement instanceof Promise) {
          animating = true;
          result = await settlement;
          animating = false;
        } else result = settlement;
        if (result.drops.length) playEffect("card_draw");
      }
      displayedHealth = battle;
      if (!battle.outcome) timeLeft = roundLimit;
      render(focus);
      if (!battle.outcome && !hasPlayableCard(battle.hand)) {
        submit({ kind: "cards", indices: [] });
        return;
      }
      resumeClock();
      if (!cues.length && !result) return;
      cueTimer = window.setTimeout(
        () => {
          cues = [];
          roundLog = [];
          if (result) {
            if (!dialog.querySelector(".battle-outcome")) render();
            cueTimer = window.setTimeout(
              () => {
                showResult = true;
                if (
                  result?.levelUps.length &&
                  !result.beastLevelUp?.evolutions.length
                )
                  playEffect("beast_levelup");
                render("confirm");
              },
              Math.max(1, 220 / speed),
            );
          } else {
            dialog.querySelector(".battle-cue")?.remove();
          }
        },
        cues.length ? Math.max(1, (animated ? 220 : 1000) / speed) : 0,
      );
    }

    function auto() {
      pauseClock();
      selected.clear();
      battle.auto();
      roundLog = battle.log.slice(-4);
      cues = [];
      finishRound();
    }

    dialog.onclick = async (event) => {
      const target = (event.target as HTMLElement).closest<HTMLButtonElement>(
        "button",
      );
      const { playback: control, battleAction: action } = target?.dataset ?? {};
      if (playback) {
        if (
          control === "skip" ||
          (!target && (event.target as HTMLElement).closest(".battle-arena"))
        )
          playback.abort();
        return;
      }
      if (control === "speed" && !animating) {
        speed = nextBattleSpeed(dialog, speed);
        return;
      }
      if (animating || !action || target?.disabled) return;
      if (action === "confirm") {
        dialog.close();
        dialog.remove();
        if (result)
          await showPartyGrowth(parent, result.save, result.levelUps, "battle");
        resolve();
        return;
      }
      if (action.startsWith("card-")) {
        const index = Number(action.slice(5));
        if (selected.has(index)) selected.delete(index);
        else selected.add(index);
        recentCard = selected.has(index) ? index : [...selected].at(-1);
        render(action);
        return;
      }
      if (action === "auto") return auto();

      if (action === "items") {
        const items = battleItemIds.filter((id) => battle.items?.[id]);
        const choice = new AbortController();
        itemChoice = choice;
        const index = await cityChoice(
          parent,
          "戰鬥道具",
          battle.hp >= battle.hero.hp
            ? "已經是滿血"
            : items.length
              ? "使用道具會消耗一次行動。"
              : "目前沒有回復道具。",
          [
            ...items.map((id) => ({
              label: `${shopItems[id].name} × ${battle.items![id]}`,
              disabled: !battle.canUseItem(id),
              icon: itemIcon(id),
            })),
            { label: "返回" },
          ],
          false,
          choice.signal,
        );
        itemChoice = undefined;
        if (choice.signal.aborted) return;
        const id = items[index];
        if (id) submit({ kind: "item", id }, "items");
        return;
      }
      if (action === "play")
        submit({ kind: "cards", indices: [...selected] }, action);
    };

    function submit(move: BattleAction, focus = "play", autoSelect = false) {
      if (animating || battle.outcome) return;
      const start = battle.log.length;
      const before = battle.health;
      const selection =
        move.kind === "cards"
          ? evaluateSelection(battle.hand, move.indices)
          : undefined;
      if (!battle.play(move, autoSelect)) return;
      pauseClock();
      roundLog = battle.log.slice(start);
      cues = [];
      if (battle.chain)
        cues.push({
          className: "battle-chain",
          text: `靈能連鎖・${battle.chain}`,
        });
      if (
        roundLog.includes(
          `${battle.special.name}・${battle.special.description}`,
        )
      )
        cues.push({
          className: "battle-special-cue",
          text: battle.special.name,
        });
      selected.clear();
      playEffect("turn");
      void animateRound(
        focus,
        start,
        before,
        selection?.kind === "chain" || selection?.kind === "special"
          ? selection.element
          : undefined,
      );
    }

    if (timed) {
      document.addEventListener("visibilitychange", syncVisibility);
      dialog.addEventListener(
        "close",
        () => {
          pauseClock();
          document.removeEventListener("visibilitychange", syncVisibility);
        },
        { once: true },
      );
    }
    render("card-0");
    openAudioDialog(dialog);
    if (automatic && !battle.outcome) auto();
    else if (battle.outcome) finishRound();
    else if (!hasPlayableCard(battle.hand))
      submit({ kind: "cards", indices: [] });
    else {
      dialog
        .querySelector<HTMLButtonElement>(
          '[data-battle-action^="card-"]:not(:disabled)',
        )
        ?.focus();
      resumeClock();
    }
  });
}
