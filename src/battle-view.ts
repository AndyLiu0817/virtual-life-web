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
import type { Battle, BattleAction, settleBattle } from "./game/battle";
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
  `<div class="battle-hp"><span>${label} HP ${hp}／${max}</span><progress aria-label="${label} HP" value="${hp}" max="${max}"></progress></div>`;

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
  const dialog = modal(parent, battle.enemy.name, true);
  dialog.classList.add("battle-session");
  const active = battle.save.chenxi.beast;
  const ally = active && beastStats(active.species, active.level);
  const selected = new Set<number>();
  const pageSize = 8;
  let page = 0;
  let roundLog: string[] = [];
  let result: Settlement | undefined;
  let showResult = false;
  let cues: { className: string; text: string }[] = [];
  let cueElement: Element | undefined;
  let cardNotices: string[] = [];
  let cueTimer: number | undefined;

  return new Promise<void>((resolve) => {
    function render(focus?: string) {
      const { enemy, special, outcome, round } = battle;
      const lastPage = Math.max(
        0,
        Math.ceil(battle.hand.length / pageSize) - 1,
      );
      page = Math.min(page, lastPage);
      const locked = !!outcome;
      const appeared = outcome && !cues.length;
      const specialLabel = `<span>必殺技</span><strong>${special.name}</strong>`;
      dialog.innerHTML = `<main class="battle-play">
        <header class="battle-enemy">${icon(enemy.element)}<div><h2>${enemy.name} Lv${enemy.level}</h2>${hpBar("對手", battle.enemyHp, enemy.hp)}</div></header>
        <section class="battle-arena" aria-label="戰場">
          <div class="battle-spotlight" aria-live="polite">
            ${appeared ? `<h2 class="battle-outcome">${outcomes[outcome]}</h2>` : `<span>第 ${Math.max(1, round)} 回合</span>`}
            ${cues.length ? `<div class="battle-cue" style="--element:${color(cueElement)}">${cues.map(({ className, text }) => `<span class="${className}">${text}</span>`).join("")}</div>` : ""}
          </div>
          ${
            showResult && result && outcome
              ? `<section class="battle-result" role="region" aria-label="${outcomes[outcome]}結算">
            <h3>戰鬥結算</h3><dl>${resultRows(battle, result)}</dl>${button("確定", "confirm")}
          </section>`
              : `<div class="battle-arena-detail">
            ${ally && active ? `<div class="battle-ally${hasAssist() ? " battle-ally-active" : ""}">${icon(ally.element)}<strong>${ally.name} Lv${active.level}</strong>${hasAssist() ? `<span>${ally.name} 助攻</span>` : ""}</div>` : ""}
            <div class="battle-report"><h3>戰報</h3>${cardNotices.length ? `<p class="battle-notice">出牌・${cardNotices.join("、")}</p>` : ""}<div class="battle-log" tabindex="0" aria-live="polite">${roundLog.map((line) => `<div>${line}</div>`).join("") || "選擇行動"}</div></div>
          </div>`
          }
        </section>
        <section class="battle-controls" aria-label="戰鬥操作">
          <div class="battle-side">${hpBar("主角", battle.hp, battle.hero.hp)}${showResult ? "" : button("自動結束", "auto", locked)}</div>
          ${
            showResult
              ? ""
              : `<div class="battle-actions">
            ${button("普通攻擊", "attack", locked)}
            <button type="button" data-battle-action="special" title="${special.description}" ${!battle.canSpecial || locked ? "disabled" : ""}>${specialLabel}</button>
            <div class="battle-play-card">${button("出牌", "play", !selected.size || locked)}
              <div class="battle-combat-stats" aria-label="目前攻擊力與防禦力"><span>攻 ${number.format(battle.currentAttack)}</span><span>防 ${number.format(battle.currentDefense)}</span></div>
            </div>
          </div>
          <section aria-label="手牌">
            <div class="battle-hand">${
              battle.hand
                .slice(page * pageSize, (page + 1) * pageSize)
                .map((id, slot) => {
                  const index = page * pageSize + slot;
                  if (!isCardId(id)) return "";
                  const card = battleCards[id];
                  const hint =
                    id === "swap" ? "魔王戰才能用" : card.description;
                  return `<button type="button" data-battle-action="card-${index}" title="${hint}" aria-pressed="${selected.has(index)}" ${id === "swap" || locked ? "disabled" : ""}>
                <strong style="--element:${color(card.element)}">${card.name}</strong><span>${card.element}・${card.rarity}</span><span class="battle-card-hint">${hint}</span></button>`;
                })
                .join("") || "<p>目前沒有手牌。</p>"
            }</div>
            ${lastPage ? `<div class="battle-pages">${button("上一頁", "previous", page === 0 || locked)}<span>${page + 1}／${lastPage + 1}・已選 ${selected.size} 張</span>${button("下一頁", "next", page === lastPage || locked)}</div>` : ""}
          </section>`
          }
        </section>
      </main>`;
      dialog.dataset.round = String(round);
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

    function hasAssist() {
      return (
        ally &&
        roundLog.some((line) =>
          line.startsWith(`${ally.name}・${ally.skill.name} −`),
        )
      );
    }

    function finishRound(focus?: string) {
      window.clearTimeout(cueTimer);
      if (battle.outcome) result = settle();
      render(focus);
      if (!cues.length && !result) return;
      cueTimer = window.setTimeout(
        () => {
          cues = [];
          if (result) {
            if (!dialog.querySelector(".battle-outcome")) render();
            cueTimer = window.setTimeout(() => {
              showResult = true;
              render("confirm");
            }, 220);
          } else dialog.querySelector(".battle-cue")?.remove();
        },
        cues.length ? 550 : 0,
      );
    }

    function auto() {
      selected.clear();
      battle.auto();
      roundLog = [];
      cardNotices = [];
      cues = [];
      finishRound();
    }

    dialog.onclick = (event) => {
      const target = (event.target as HTMLElement).closest<HTMLButtonElement>(
        "button",
      );
      const action = target?.dataset.battleAction;
      if (!action || target?.disabled) return;
      if (action === "confirm") {
        dialog.close();
        dialog.remove();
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
        render(action);
        return;
      }
      if (action === "auto") return auto();

      const move: BattleAction =
        action === "play"
          ? { kind: "cards", indices: [...selected] }
          : { kind: action === "special" ? "special" : "attack" };
      const start = battle.log.length;
      if (!battle.play(move)) return;
      roundLog = battle.log.slice(start);
      cardNotices = [
        ...new Set(
          Object.values(battleCards)
            .map(({ name }) => name)
            .filter((name) => roundLog.includes(name)),
        ),
      ];
      cues = [];
      cueElement = battle.chain;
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
      finishRound(action);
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
