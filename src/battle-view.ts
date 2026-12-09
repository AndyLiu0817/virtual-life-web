import { shadowActionFrames, shadowBeastSprite } from "./shadow-beast-art";
import { showBeastGrowth } from "./beast-evolution";
import { shopItems } from "./data/chenxi-economy";
import { battleItemIds, isBattleItem } from "./game/chenxi-items";
import { cityChoice } from "./chenxi-tiles/dialog";
import boy from "./board-art/university/boy-stand.webp";
import girl from "./board-art/university/girl-stand.webp";
import { beastSprite, spriteMarkup, spriteSizing } from "./battle-art";
import { openAudioDialog, playEffect } from "./audio";
import { battleCards, isCardId, type CardId } from "./data/battle-cards";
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
import "./battle-view.css";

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
      return `<button type="button" value="${id}">${icon(beast.element)}
      <strong>${beast.names[0]}・${beast.element}</strong>
      <span>${beast.role}</span>
      <span>Lv1・HP ${beast.hp}・攻 ${beast.attack}・防 ${beast.defense}・速 ${beast.speed}</span>
      <span>${beast.basic.name}／${beast.skill.name}</span></button>`;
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

export function cardFace(id: CardId) {
  const card = battleCards[id];
  return `<strong style="--element:${color(card.element)}">${card.name}・${card.element}・${card.rarity}</strong><span>${card.description}</span>`;
}

export function showHand(parent: HTMLElement, hand: string[]) {
  const dialog = modal(parent, "戰鬥卡");
  dialog.innerHTML = `<main class="battle-panel"><h2>戰鬥卡</h2><ul class="battle-collection">${
    hand
      .filter(isCardId)
      .map((id) => `<li>${cardFace(id)}</li>`)
      .join("") || "<li>目前沒有戰鬥卡。</li>"
  }</ul><form method="dialog"><button autofocus>關閉</button></form></main>`;
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  openAudioDialog(dialog);
}

export function showCardDraw(parent: HTMLElement, id: CardId) {
  const dialog = modal(parent, "抽到戰鬥卡");
  dialog.innerHTML = `<main class="battle-panel"><h2>抽到戰鬥卡</h2><div class="battle-card-face">${cardFace(id)}</div><form method="dialog"><button autofocus>確定</button></form></main>`;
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

// Card faces use short labels; the selected-card bubble keeps the full effect.
const shortEffects: Record<CardId, string> = {
  power: "攻×2",
  berserk: "攻+50%",
  critical: "攻×1.5",
  firstaid: "回50%",
  allheal: "回30%",
  drain: "吸30%",
  initiative: "先出手",
  dodge: "躲一次",
  combo: "攻兩次",
  resonance: "靈獸合擊",
  seal: "封印一次",
  charge: "立即必殺",
  scan: "敵防減半",
  wall: "防×2",
  escape: "撤退",
  swap: "魔王戰限定",
};

type Settlement = ReturnType<typeof settleBattle>;
const outcomes = { win: "戰鬥勝利", loss: "戰鬥落敗", escape: "成功撤退" };
const number = new Intl.NumberFormat("zh-TW", { maximumFractionDigits: 2 });

function resultRows(battle: Battle, result: Settlement) {
  const { cash, xp, bonus, penalty, drop, upgraded, save } = result;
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
  if (upgraded)
    rows.push([
      "靈獸升級",
      `${beastStats(upgraded.species, upgraded.level).name} 升到 Lv${upgraded.level}`,
    ]);
  if (drop) rows.push(["獲得戰鬥卡", battleCards[drop].name]);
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
  settle: () => Settlement,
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
  const heroFrames = actionFrames(battle.save.gender);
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
  const dialog = modal(parent, opponentLabel, true);
  dialog.classList.add("battle-session");
  const selected = new Set<number>();
  const pageSize = 8;
  let page = 0;
  let roundLog: string[] = [];
  let result: Settlement | undefined;
  let showResult = false;
  let cues: { className: string; text: string }[] = [];
  let animating = false;
  let displayedHealth: BattleHealth = battle;
  let recentCard: number | undefined;
  // This clock is visual only. Expiring it does not select or play a move.
  let roundStarted = performance.now();
  const remaining = () =>
    String(
      Math.max(0, 36 - Math.floor((performance.now() - roundStarted) / 1000)),
    ).padStart(2, "0");
  const clock = window.setInterval(() => {
    const timer = dialog.querySelector(".battle-timer");
    if (timer && !animating && !battle.outcome) timer.textContent = remaining();
  }, 250);
  let cueTimer: number | undefined;

  return new Promise<void>((resolve) => {
    function render(focus?: string, countdown = remaining()) {
      const { enemy, special, outcome, round } = battle;
      const lastPage = Math.max(
        0,
        Math.ceil(battle.hand.length / pageSize) - 1,
      );
      page = Math.min(page, lastPage);
      const locked = animating || !!outcome;
      const appeared = outcome && !animating && !cues.length;
      const specialLabel = `<span>必殺技</span><strong>${special.name}</strong>`;
      dialog.innerHTML = `<main class="battle-play">
        <header class="battle-hud">
          <div class="battle-enemy"><hgroup><h2>${enemyName}</h2>${owner ? `<p class="battle-owner">${owner}</p>` : ""}</hgroup>${hpBar("對手", displayedHealth.enemyHp, enemy.hp)}</div>
          <span class="battle-timer" aria-label="回合倒數">${countdown}</span>
          <div class="battle-side"><h2></h2>${hpBar("主角", displayedHealth.hp, battle.hero.hp)}</div>
        </header>
        <section class="battle-arena" aria-label="擂台">
          <div class="battle-stage">
            <div class="battle-actor battle-opponent" aria-label="${opponentLabel}" ${owner === "影" ? 'data-owner="影"' : ""} ${enemySprite ? spriteSizing(enemySprite) : ""}>
              ${enemySprite ? spriteMarkup(enemySprite, "opponent", enemyFrames, shadowArt) : icon(enemy.element)}
              <small>${enemyName}</small><div class="battle-hits"></div>
            </div>
            ${ally ? `<div class="battle-actor battle-ally" ${allySprite ? spriteSizing(allySprite) : ""}>${allySprite ? spriteMarkup(allySprite, "ally", allyFrames) : icon(ally.element)}<small>${ally.name}</small><strong data-assist>${ally.name} 助攻</strong></div>` : ""}
            <div class="battle-actor battle-hero"><img class="battle-hero-stand" src="${battle.save.gender === "girl" ? girl : boy}" alt="">${heroFrames}<div class="battle-hits"></div></div>
          </div>
          <div class="battle-spotlight" aria-live="polite">
            ${appeared && !showResult ? `<h2 class="battle-outcome">${outcomes[outcome]}</h2>` : ""}
            ${cues.length ? `<div class="battle-cue">${cues.map(({ className, text }) => `<span class="${className}">${text}</span>`).join("")}</div>` : ""}
          </div>
          ${
            showResult && result && outcome
              ? `<section class="battle-result" role="region" aria-label="${outcomes[outcome]}結算">
            <h2 class="battle-outcome">${outcomes[outcome]}</h2><h3>戰鬥結算</h3>
            <dl>${resultRows(battle, result)}</dl>${button("確定", "confirm")}
          </section>`
              : ""
          }
          <div class="battle-log" role="status">${roundLog.map((line) => `<div>${line}</div>`).join("")}</div>
        </section>
        ${
          showResult
            ? ""
            : `<section class="battle-controls" aria-label="戰鬥操作">
          <section aria-label="手牌" class="battle-deck">
            ${lastPage ? `<div class="battle-pages">${button("上一頁", "previous", page === 0 || locked)}<span>${page + 1}／${lastPage + 1}</span>${button("下一頁", "next", page === lastPage || locked)}</div>` : ""}
            <div class="battle-hand">${
              battle.hand
                .slice(page * pageSize, (page + 1) * pageSize)
                .map((id, slot) => {
                  const index = page * pageSize + slot;
                  if (!isCardId(id)) return "";
                  const card = battleCards[id];
                  const hint =
                    id === "swap" ? "魔王戰才能用" : card.description;
                  return `<div class="battle-card-slot">
                  ${selected.has(index) && recentCard === index ? `<span class="battle-card-hint" data-row="${Math.floor(slot / 4)}" style="--slot:${slot % 4}">${hint}</span>` : ""}
                  <button type="button" data-battle-action="card-${index}" aria-label="${card.name}・${card.element}・${shortEffects[id]}" title="${hint}" aria-pressed="${selected.has(index)}" ${id === "swap" || locked ? "disabled" : ""} data-element="${card.element}" style="--element:${color(card.element)}">
                    <strong><i>${card.element}</i>${card.name}</strong>
                    <span class="battle-card-symbol" data-element="${card.element}" aria-hidden="true"></span>
                    <b>${shortEffects[id]}</b>
                  </button></div>`;
                })
                .join("") || "<p>目前沒有手牌。</p>"
            }</div>
          </section>
          <div class="battle-actions">
            ${button("普通攻擊", "attack", locked)}
            ${button('<span aria-hidden="true"></span>出牌', "play", !selected.size || locked)}
            <div class="battle-combat-stats" aria-label="目前攻擊力與防禦力"><span>攻擊力：${number.format(battle.currentAttack)}</span><span>防禦力：${number.format(battle.currentDefense)}</span></div>
            <button type="button" data-battle-action="special" title="${special.description}" ${!battle.canSpecial || locked ? "disabled" : ""}>${specialLabel}</button>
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
      const focusTarget = dialog.querySelector<HTMLButtonElement>(
        `[data-battle-action="${focus}"]:not(:disabled)`,
      );
      (
        focusTarget ??
        dialog.querySelector<HTMLButtonElement>(
          '[data-battle-action="attack"]:not(:disabled)',
        )
      )?.focus({ preventScroll: true });
    }

    async function animateRound(
      focus: string,
      start: number,
      before: BattleHealth,
    ) {
      const steps = roundAnimation(
        roundLog,
        (index) => battle.healthLog.get(start + index),
        battle.enemy.name,
        ally ? `${ally.name}・${ally.skill.name}` : undefined,
      );
      if (!steps.length) {
        finishRound(focus);
        return;
      }
      window.clearTimeout(cueTimer);
      animating = true;
      const resolvedLog = roundLog;
      roundLog = [];
      displayedHealth = before;
      render(
        undefined,
        dialog.querySelector(".battle-timer")?.textContent ?? remaining(),
      );
      const actors = {
        hero: dialog.querySelector<HTMLElement>(".battle-hero")!,
        opponent: dialog.querySelector<HTMLElement>(".battle-opponent")!,
        ally: dialog.querySelector<HTMLElement>(".battle-ally"),
      };
      const pause = (ms: number) =>
        new Promise<void>((done) => window.setTimeout(done, ms));
      const pose = (actor: Actor, frame: Pose) => {
        actors[actor]!.dataset.pose = frame;
      };
      const bars = {
        hero: dialog.querySelector<HTMLProgressElement>(
          ".battle-side progress",
        )!,
        opponent: dialog.querySelector<HTMLProgressElement>(
          ".battle-enemy progress",
        )!,
      };
      const updateHealth = (health: BattleHealth) => {
        displayedHealth = health;
        for (const [bar, value] of [
          [bars.hero, health.hp],
          [bars.opponent, health.enemyHp],
        ] as const) {
          bar.value = value;
          bar.nextElementSibling!.textContent = `${value}／${bar.max}`;
        }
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
      const reset = () => {
        for (const actor of Object.values(actors)) {
          if (actor) delete actor.dataset.pose;
          actor?.querySelector(".battle-hits")?.replaceChildren();
        }
      };

      for (const step of steps) {
        if (!("actor" in step)) {
          const gained = step.health.hp - displayedHealth.hp;
          updateHealth(step.health);
          if (gained > 0) {
            showNumber(
              "hero",
              { text: `${step.text} +${gained}`, number: `+${gained}` },
              true,
            );
            await pause(220);
            reset();
          }
          continue;
        }
        const { actor, hits, reflected } = step;
        pose(actor, "charge");
        await pause(290);
        pose(actor, "attack");
        const target = actor === "opponent" ? "hero" : "opponent";
        if (!hits.length) await pause(270);
        for (const [index, hit] of hits.entries()) {
          impact(target, hit);
          await pause((reflected ? 210 : 270) / hits.length);
          if (index < hits.length - 1) {
            reset();
            await pause(45);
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
      roundLog = resolvedLog;
      animating = false;
      finishRound(focus, true);
    }

    function finishRound(focus?: string, animated = false) {
      window.clearTimeout(cueTimer);
      if (battle.outcome) result = settle();
      displayedHealth = battle;
      roundStarted = performance.now();
      render(focus);
      if (!cues.length && !result) return;
      cueTimer = window.setTimeout(
        () => {
          cues = [];
          roundLog = [];
          if (result) {
            if (!dialog.querySelector(".battle-outcome")) render();
            cueTimer = window.setTimeout(() => {
              showResult = true;
              if (
                result?.beastLevelUp &&
                !result.beastLevelUp.evolutions.length
              )
                playEffect("beast_levelup");
              render("confirm");
            }, 220);
          } else {
            dialog.querySelector(".battle-cue")?.remove();
          }
        },
        cues.length ? (animated ? 220 : 1000) : 0,
      );
    }

    function auto() {
      selected.clear();
      battle.auto();
      roundLog = [];
      cues = [];
      finishRound();
    }

    dialog.onclick = async (event) => {
      const target = (event.target as HTMLElement).closest<HTMLButtonElement>(
        "button",
      );
      const action = target?.dataset.battleAction;
      if (animating || !action || target?.disabled) return;
      if (action === "confirm") {
        window.clearInterval(clock);
        dialog.close();
        dialog.remove();
        if (result?.beastLevelUp)
          await showBeastGrowth(
            parent,
            result.save,
            result.beastLevelUp,
            "battle",
          );
        resolve();
        return;
      }
      if (action === "previous" || action === "next") {
        page += action === "previous" ? -1 : 1;
        render(action);
        return;
      }
      if (action.startsWith("card-")) {
        const index = Number(action.slice(5));
        const escape = battle.hand[index] === "escape";
        if (selected.has(index)) selected.delete(index);
        else if (escape) {
          selected.clear();
          selected.add(index);
        } else {
          for (const pick of selected)
            if (battle.hand[pick] === "escape") selected.delete(pick);
          if (selected.size < 2) selected.add(index);
        }
        recentCard = selected.has(index) ? index : [...selected].at(-1);
        render(action);
        return;
      }
      if (action === "auto") return auto();

      let choice = action;
      if (action === "items") {
        const items = battleItemIds.filter((id) => battle.items?.[id]);
        const selected = await cityChoice(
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
            })),
            { label: "返回" },
          ],
        );
        if (!items[selected]) return;
        choice = items[selected];
      }
      const move: BattleAction = isBattleItem(choice)
        ? { kind: "item", id: choice }
        : action === "play"
          ? { kind: "cards", indices: [...selected] }
          : { kind: action === "special" ? "special" : "attack" };
      const start = battle.log.length;
      const before = { hp: battle.hp, enemyHp: battle.enemyHp };
      if (!battle.play(move)) return;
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
      void animateRound(action, start, before);
    };
    render("attack");
    openAudioDialog(dialog);
    if (automatic && !battle.outcome) auto();
    else if (battle.outcome) finishRound();
    else
      dialog
        .querySelector<HTMLButtonElement>('[data-battle-action="attack"]')
        ?.focus();
  });
}
