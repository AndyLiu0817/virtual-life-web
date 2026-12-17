import { beastStats, isBeastId } from "../data/beasts";
import { districtLabel } from "../data/chenxi-board";
import { stocks, type StockId } from "../data/chenxi-stocks";
import { chenxiMoney } from "../data/chenxi-story";
import { mapCardTuning, trapCosts } from "../data/map-card-tuning";
import { starterMapCards, toll } from "../game/chenxi";
import { isTrap, trapTargets } from "../game/map-card-traps";
import { openAudioDialog } from "../audio";
import { artImage, removeFailedCardImage } from "../battle-card-face";
import {
  mapCardCategories,
  mapCards,
  isMapCardId,
  type MapCardId,
} from "../data/map-cards";
import {
  chenxiTileName,
  fixedDicePreview,
  jobDestinations,
  mapCardRestriction,
  type MapCardPlay,
  type MoveCardPlay,
} from "../game/chenxi-map-cards";
import type { Save } from "../game/saves";
import { mapCardArt } from "../map-card-art";
import { mapCardFace, mapCardLabel } from "../map-card-face";
import "./map-hand.css";

export function showStarterMapCards(parent: HTMLElement) {
  const dialog = document.createElement("dialog");
  dialog.className = "map-hand starter-map-cards";
  dialog.setAttribute("aria-labelledby", "starter-map-cards-title");
  dialog.innerHTML = `<form method="dialog">
    <h2 id="starter-map-cards-title">獲得 ${starterMapCards.length} 張卡片</h2>
    <ul>${starterMapCards
      .map((id) => {
        const { name, description } = mapCards[id];
        return `<li data-map-card-id="${id}">
          ${artImage(mapCardArt(id), "starter-map-card-art")}
          <h3>${name}</h3>
          <p>${description}</p>
        </li>`;
      })
      .join("")}</ul>
    <button autofocus>確認</button>
  </form>`;
  dialog.addEventListener("error", removeFailedCardImage, true);
  dialog.addEventListener("cancel", (event) => event.preventDefault());
  parent.append(dialog);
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

export function showMapHand(
  parent: HTMLElement,
  save: Save,
): Promise<MapCardPlay | null> {
  const dialog = document.createElement("dialog");
  dialog.className = "map-hand";
  dialog.setAttribute("aria-label", "地圖卡手牌");
  dialog.addEventListener("error", removeFailedCardImage, true);
  parent.append(dialog);
  const hand = save.chenxi.mapHand.filter(isMapCardId);
  let category =
    mapCardCategories.find((value) =>
      hand.some((id) => mapCards[id].category === value),
    ) ?? "移動";
  let selected: MapCardId | null = null;
  let confirming = false;
  let locked = false;
  let steps = 2;
  let tile = jobDestinations[0];
  let result: MapCardPlay | null = null;
  let trapTarget: number | StockId | undefined;

  function targetOptions(id: MapCardId) {
    if (!isTrap(id)) return [];
    return trapTargets(save, id, "shadow").map((value) => {
      if (typeof value === "string") {
        const { price, shadow } = save.chenxi.stocks.market[value];
        return {
          value,
          text: `${stocks.find((stock) => stock.id === value)!.name}・現價 ${chenxiMoney(price)}・影持 ${shadow} 股`,
        };
      }
      if (id === "closure")
        return {
          value,
          text: `${districtLabel(value)}・Lv${save.chenxi.districts[value].level}・過路費 ${chenxiMoney(toll(save, value, save.chenxi.shadow.job))}`,
        };
      const { species, level } = save.chenxi.economy.lots[value];
      const name = isBeastId(species)
        ? beastStats(species, level).name
        : "靈獸";
      return { value, text: `${districtLabel(value)}・${name} Lv ${level}` };
    });
  }

  function trapSummary(id: MapCardId) {
    const name = mapCards[id].name;
    const [cost] = trapCosts[mapCards[id].grade];
    let detail: string = mapCards[id].description;
    if (id === "closure" && typeof trapTarget === "number")
      detail = `影的${districtLabel(trapTarget)} ${mapCardTuning.closureTurns} 回合不收過路費。`;
    if (id === "beastaway" && typeof trapTarget === "number")
      detail = `影的第 ${trapTarget + 1} 格靈獸會離開。`;
    if (id === "bearrumor" && typeof trapTarget === "string") {
      const stock = stocks.find((stock) => stock.id === trapTarget)!;
      const shares = save.chenxi.stocks.market[trapTarget].player;
      detail = `${stock.name}立即下跌 ${mapCardTuning.bearSwing * 100}%。${shares ? `你持有 ${shares} 股，也會受影響。` : ""}`;
    }
    return `使用「${name}」：${detail}代價：隨機一項四維 −${cost}。`;
  }

  function render(focus?: string) {
    const cards = [...new Set(hand)].filter(
      (id) => mapCards[id].category === category,
    );
    const reason = selected ? mapCardRestriction(save, selected) : "";
    const targets = confirming && selected ? targetOptions(selected) : [];
    const trap = selected && isTrap(selected);
    dialog.innerHTML = `<header><h2>地圖卡手牌</h2><button data-action="close">關閉</button></header>
      <nav aria-label="卡片類別">${mapCardCategories
        .map(
          (value) =>
            `<button data-category-tab="${value}" aria-pressed="${category === value}">${value}</button>`,
        )
        .join("")}</nav>
      <div class="map-hand-grid">${
        cards
          .map((id) => {
            const count = hand.filter((owned) => owned === id).length;
            return `<button class="map-hand-card" data-pick="${id}" aria-pressed="${id === selected}" aria-label="${mapCardLabel(id)}，${count} 張">${mapCardFace(id)}<span class="map-hand-count">×${count}</span></button>`;
          })
          .join("") || "<p>目前沒有地圖卡。</p>"
      }</div>
      ${
        selected
          ? `<section class="map-hand-detail">
        ${
          confirming
            ? trap
              ? `<p data-trap-summary aria-live="polite">${trapSummary(selected)}</p>`
              : `<p>確定使用「${mapCards[selected].name}」？</p>`
            : `<p>${mapCards[selected].description}</p>`
        }
        ${
          targets.length
            ? `<label>${selected === "closure" ? "街區" : selected === "beastaway" ? "駐守靈獸" : "股票"}
          <select data-trap-target>${targets.map(({ value, text }) => `<option value="${value}" ${value === trapTarget ? "selected" : ""}>${text}</option>`).join("")}</select></label>`
            : ""
        }
        ${reason ? `<p>${reason}</p>` : ""}
        ${
          confirming && selected === "fixeddice"
            ? `<label>步數 <select data-steps>${Array.from(
                { length: 11 },
                (_, i) => i + 2,
              )
                .map(
                  (n) =>
                    `<option ${steps === n ? "selected" : ""}>${n}</option>`,
                )
                .join(
                  "",
                )}</select></label><output aria-live="polite">落在：${fixedDicePreview(save, steps)}</output>`
            : ""
        }
        ${confirming && selected === "backdoor" ? `<label>職業格 <select data-destination>${jobDestinations.map((id) => `<option value="${id}" ${tile === id ? "selected" : ""}>${chenxiTileName(id)}</option>`).join("")}</select></label>` : ""}
        <div>${confirming ? '<button data-action="confirm">確定使用</button><button data-action="cancel">取消</button>' : `<button data-action="use" ${reason ? "disabled" : ""}>使用</button>`}</div>
      </section>`
          : ""
      }`;
    if (focus) dialog.querySelector<HTMLElement>(focus)?.focus();
  }

  function select(id: MapCardId) {
    selected = id;
    trapTarget = targetOptions(id)[0]?.value;
    confirming = false;
    const scroll = dialog.querySelector(".map-hand-grid")!.scrollTop;
    render(`[data-pick="${id}"]`);
    const grid = dialog.querySelector(".map-hand-grid")!;
    grid.scrollTop = scroll;
    dialog
      .querySelector(`[data-pick="${id}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }

  async function confirm() {
    if (!selected || mapCardRestriction(save, selected) || locked) return;
    locked = true;
    const id = selected;
    result = isTrap(id)
      ? { id, target: trapTarget }
      : id === "fixeddice"
        ? { id, steps }
        : id === "backdoor"
          ? { id, tile }
          : { id: id as Exclude<MoveCardPlay["id"], "fixeddice" | "backdoor"> };
    const face = dialog.querySelector<HTMLElement>(
      `[data-pick="${id}"] .battle-card-face`,
    )!;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const source = face.getBoundingClientRect();
      const flying = face.cloneNode(true) as HTMLElement;
      flying.classList.add("map-hand-flight");
      flying.style.cssText = `left:${source.left}px;top:${source.top}px;width:${source.width}px;height:${source.height}px`;
      flying.setAttribute("aria-hidden", "true");
      dialog.append(flying);
      const x = (innerWidth - source.width) / 2 - source.left;
      const y = (innerHeight - source.height) / 2 - source.top;
      await flying.animate(
        [
          { transform: "none" },
          { transform: `translate(${x}px,${y}px) scale(1.35)` },
        ],
        { duration: 400, easing: "ease-out", fill: "forwards" },
      ).finished;
    }
    dialog.close();
  }

  dialog.addEventListener("change", (event) => {
    const target = event.target as HTMLSelectElement;
    if (target.matches("[data-steps]")) {
      steps = Number(target.value);
      dialog.querySelector("output")!.textContent =
        `落在：${fixedDicePreview(save, steps)}`;
    }
    if (selected && target.matches("[data-trap-target]")) {
      trapTarget = targetOptions(selected).find(
        ({ value }) => String(value) === target.value,
      )?.value;
      dialog.querySelector("[data-trap-summary]")!.textContent =
        trapSummary(selected);
    }
    if (target.matches("[data-destination]")) tile = Number(target.value);
  });
  dialog.addEventListener("click", (event) => {
    if (locked) return;
    const button = (event.target as HTMLElement).closest("button");
    if (!button) return;
    const tab = mapCardCategories.find(
      (value) => value === button.dataset.categoryTab,
    );
    if (tab) {
      category = tab;
      selected = null;
      confirming = false;
      render(`[data-category-tab="${tab}"]`);
    }
    const id = button.dataset.pick;
    if (id && isMapCardId(id)) select(id);
    switch (button.dataset.action) {
      case "close":
        dialog.close();
        break;
      case "cancel":
        confirming = false;
        render('[data-action="use"]');
        break;
      case "use":
        confirming = true;
        render(
          selected === "fixeddice"
            ? "[data-steps]"
            : selected === "backdoor"
              ? "[data-destination]"
              : selected && targetOptions(selected).length
                ? "[data-trap-target]"
                : '[data-action="confirm"]',
        );
        break;
      case "confirm":
        void confirm();
        break;
    }
  });
  dialog.addEventListener("cancel", (event) => {
    if (locked || confirming) event.preventDefault();
    if (confirming && !locked) {
      confirming = false;
      render('[data-action="use"]');
    }
  });
  dialog.addEventListener("keydown", (event) => {
    if (locked || confirming || event.target instanceof HTMLSelectElement)
      return;
    const cards = [
      ...dialog.querySelectorAll<HTMLButtonElement>("[data-pick]"),
    ];
    if (!cards.length) return;
    const current = cards.findIndex(
      (button) => button.dataset.pick === selected,
    );
    const columns = matchMedia("(orientation: portrait)").matches ? 3 : 5;
    const offset = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -columns,
      ArrowDown: columns,
    }[event.key];
    if (offset !== undefined) {
      event.preventDefault();
      cards[
        current < 0
          ? 0
          : Math.min(cards.length - 1, Math.max(0, current + offset))
      ].click();
    } else if (
      event.key === "Enter" &&
      current >= 0 &&
      document.activeElement === cards[current]
    ) {
      event.preventDefault();
      dialog.querySelector<HTMLButtonElement>('[data-action="use"]')?.click();
    }
  });
  render();
  return new Promise((resolve) => {
    dialog.addEventListener(
      "close",
      () => {
        dialog.remove();
        resolve(result);
      },
      { once: true },
    );
    openAudioDialog(dialog);
  });
}
