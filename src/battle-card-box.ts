import { openAudioDialog } from "./audio";
import { cardSummary } from "./battle-view";
import { cardThumbnail, removeFailedCardImage } from "./battle-card-face";
import { basicAttackIds, battleCards, isCardId } from "./data/battle-cards";
import { battleTuning } from "./data/battle-tuning";
import { cardGrades } from "./data/card-grades";
import { editBattleDeck } from "./game/battle-deck";
import type { Save } from "./game/saves";
import "./battle-card-box.css";

const elements = basicAttackIds.map((id) => battleCards[id].element);

export async function showBattleCardBox(
  parent: HTMLElement,
  getSave: () => Save,
  commit: (save: Save) => void,
) {
  const initial = getSave();
  const deck = {
    hand: [...initial.chenxi.hand],
    cardBox: [...initial.chenxi.cardBox],
  };
  const dialog = document.createElement("dialog");
  dialog.className = "battle-card-box";
  dialog.setAttribute("aria-labelledby", "battle-card-box-title");
  dialog.innerHTML = `
    <h2 id="battle-card-box-title">戰鬥卡匣</h2>
    <p>開戰時依火、水、木、土、雷的順序補入一般攻擊卡，每種屬性最多 1 張，卡組上限 30 張。</p>
    <div class="battle-box-columns">
      <section aria-labelledby="battle-box-deck"><h3 id="battle-box-deck"></h3><ul data-box-list="hand"></ul></section>
      <section aria-labelledby="battle-box-stored"><h3 id="battle-box-stored"></h3><ul data-box-list="cardBox"></ul></section>
    </div>
    <form method="dialog"><button value="cancel">取消</button><button value="save">完成</button></form>`;
  const done = dialog.querySelector<HTMLButtonElement>('[value="save"]')!;
  const lists = {
    hand: dialog.querySelector<HTMLUListElement>('[data-box-list="hand"]')!,
    cardBox: dialog.querySelector<HTMLUListElement>(
      '[data-box-list="cardBox"]',
    )!,
  };
  function render() {
    dialog.querySelector("#battle-box-deck")!.textContent =
      `卡組 ${deck.hand.length}／${battleTuning.deckSize}`;
    dialog.querySelector("#battle-box-stored")!.textContent =
      `卡匣 ${deck.cardBox.length}`;
    done.disabled = deck.hand.length > battleTuning.deckSize;
    for (const side of ["hand", "cardBox"] as const) {
      const rows = deck[side].flatMap((id, index) =>
        isCardId(id) ? [{ id, index }] : [],
      );
      rows.sort(
        ({ id: a }, { id: b }) =>
          elements.indexOf(battleCards[a].element) -
            elements.indexOf(battleCards[b].element) ||
          cardGrades.indexOf(battleCards[b].grade) -
            cardGrades.indexOf(battleCards[a].grade),
      );
      lists[side].innerHTML = rows
        .map(
          ({ id, index }) => `
        <li><button type="button" data-card-id="${id}" data-move="${index}">
          ${cardThumbnail(id)}<span class="battle-box-card-copy">${cardSummary(id)}</span>
        </button></li>`,
        )
        .join("");
    }
  }
  dialog.addEventListener("error", removeFailedCardImage, true);
  dialog.addEventListener("click", (event) => {
    const card = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "[data-move]",
    );
    if (!card) return;
    const from = card.closest("ul") === lists.hand ? "hand" : "cardBox";
    const to = from === "hand" ? "cardBox" : "hand";
    const index = Number(card.dataset.move);
    const next = card.parentElement!.nextElementSibling;
    const nextIndex = Number(next?.querySelector("button")?.dataset.move);
    deck[to].push(...deck[from].splice(index, 1));
    render();
    const focusIndex = nextIndex > index ? nextIndex - 1 : nextIndex;
    (
      lists[from].querySelector<HTMLButtonElement>(
        `[data-move="${focusIndex}"]`,
      ) ??
      lists[from].querySelector("button") ??
      done
    ).focus({ preventScroll: true });
  });
  parent.append(dialog);
  render();
  await new Promise<void>((resolve) => {
    dialog.addEventListener(
      "close",
      () => {
        if (dialog.returnValue === "save") {
          const current = getSave();
          const next = editBattleDeck(current, deck);
          if (current !== next) commit(next);
        }
        dialog.remove();
        resolve();
      },
      { once: true },
    );
    openAudioDialog(dialog);
  });
}
