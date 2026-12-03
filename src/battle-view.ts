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
import { Battle, type BattleAction } from "./game/battle";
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

export function playBattle(parent: HTMLElement, battle: Battle) {
  if (battle.outcome) return Promise.resolve();
  const dialog = modal(parent, battle.enemy.name, true);
  const active = battle.save.chenxi.beast;
  const ally = active && beastStats(active.species, active.level);
  const selected = new Set<number>();
  const pageSize = 4;
  let page = 0;
  let finishing = false;

  return new Promise<void>((resolve) => {
    function render(focus?: string) {
      const { enemy, special, log, outcome, chain, round } = battle;
      const lastPage = Math.max(
        0,
        Math.ceil(battle.hand.length / pageSize) - 1,
      );
      page = Math.min(page, lastPage);
      const damage = [...log].reverse().find((line) => line.includes("−"));
      dialog.innerHTML = `<main class="battle-panel battle-play">
        <header class="battle-enemy">${icon(enemy.element)}<div><h2>${enemy.name} Lv${enemy.level}</h2>${hpBar("對手", battle.enemyHp, enemy.hp)}</div>
        ${damage ? `<span class="battle-damage" aria-hidden="true">${damage.slice(damage.indexOf("−"))}</span>` : ""}</header>
        <div class="battle-side">${hpBar("主角", battle.hp, battle.hero.hp)}
        ${ally && active ? `<span class="battle-ally">${icon(ally.element)}${ally.name} Lv${active.level}</span>` : ""}</div>
        <p class="battle-special">${special.name}・${special.description}</p>
        <div class="battle-actions">
          ${button("普通攻擊", "attack", !!outcome)}${button("必殺技", "special", !battle.canSpecial || !!outcome)}
          ${button("自動結束", "auto", !!outcome)}${button("出牌", "play", !selected.size || !!outcome)}
        </div>
        <section aria-label="手牌">
          <div class="battle-hand">${
            battle.hand
              .slice(page * pageSize, (page + 1) * pageSize)
              .map((id, slot) => {
                const index = page * pageSize + slot;
                if (!isCardId(id)) return "";
                return `<button type="button" data-battle-action="card-${index}" aria-pressed="${selected.has(index)}" ${id === "swap" || outcome ? "disabled" : ""}>${cardFace(id)}${id === "swap" ? "<span>魔王戰才能用</span>" : ""}</button>`;
              })
              .join("") || "<p>目前沒有手牌。</p>"
          }</div>
          ${lastPage ? `<div class="battle-pages">${button("上一頁", "previous", page === 0 || !!outcome)}<span>${page + 1}／${lastPage + 1}・已選 ${selected.size} 張</span>${button("下一頁", "next", page === lastPage || !!outcome)}</div>` : ""}
        </section>
        <div class="battle-log" aria-live="polite">${
          log
            .slice(-3)
            .map((line) => `<div>${line}</div>`)
            .join("") || "選擇行動"
        }</div>
        ${chain ? `<div class="battle-chain" style="--element:${color(chain)}"><span>靈能連鎖・${chain}</span></div>` : ""}
        </main>`;
      dialog.dataset.round = String(round);
      const focusTarget =
        dialog.querySelector<HTMLButtonElement>(
          `[data-battle-action="${focus}"]:not(:disabled)`,
        ) ?? dialog.querySelector<HTMLButtonElement>("button:not(:disabled)");
      focusTarget?.focus({ preventScroll: true });
    }

    function finish() {
      finishing = true;
      dialog.close();
      dialog.remove();
      resolve();
    }

    dialog.onclick = (event) => {
      if (finishing) return;
      const target = (event.target as HTMLElement).closest<HTMLButtonElement>(
        "button",
      );
      const action = target?.dataset.battleAction;
      if (!action || target?.disabled) return;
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
      if (action === "auto") {
        battle.auto();
        finish();
        return;
      }
      const move: BattleAction =
        action === "play"
          ? { kind: "cards", indices: [...selected] }
          : { kind: action === "special" ? "special" : "attack" };
      if (!battle.play(move)) return;
      selected.clear();
      playEffect("turn");
      render(action);
      if (battle.outcome) {
        finishing = true;
        window.setTimeout(finish, battle.chain ? 550 : 350);
      }
    };
    render();
    openAudioDialog(dialog);
  });
}
