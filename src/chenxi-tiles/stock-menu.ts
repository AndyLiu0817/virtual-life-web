import { chenxiStocks as rules, stocks } from "../data/chenxi-stocks";
import { stockValue, totalAssets } from "../game/campaign";
import {
  buyStock,
  feeRate,
  majorityHolder,
  maxBuy,
  remainingShares,
  sellStock,
  type StockEntry,
} from "../game/chenxi-stocks";
import { stockJob } from "../game/chenxi-perks";
import type { Save } from "../game/saves";
import { cityDialog, money } from "./dialog";
import { removeFailedStockIcon, stockIcon } from "./stock-icon";
import "./stocks.css";

function trendChart(name: string, { history, price }: StockEntry) {
  const points = history.at(-1) === price ? history : [...history, price];
  const low = Math.min(...points);
  const high = Math.max(...points);
  const coordinates = points.map((point, index) => {
    const x =
      points.length === 1 ? 80 : 4 + (152 * index) / (points.length - 1);
    const y = low === high ? 20 : 34 - (28 * (point - low)) / (high - low);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });
  const drawing =
    coordinates.length === 1
      ? '<circle cx="80" cy="20" r="3" fill="currentColor"/>'
      : `<polyline points="${coordinates.join(" ")}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
  return `<svg class="chenxi-stk-chart" viewBox="0 0 160 40" preserveAspectRatio="none" role="img" aria-label="${name}近 ${points.length} 回股價走勢，由 ${money(points[0])} 到 ${money(price)}">${drawing}</svg>`;
}

export async function showStocks(
  app: HTMLElement,
  getSave: () => Save,
  commit: (save: Save) => void,
) {
  if (!getSave().chenxi.story.awakened) return;
  const { dialog, closed, open } = cityDialog(
    app,
    "晨曦股市",
    "chenxi-a-stocks",
  );
  dialog.innerHTML = `
    <header class="chenxi-a-header"><h2>晨曦股市</h2>
      <div><p class="chenxi-stk-cash" aria-live="polite"></p><p class="chenxi-stk-fee"></p></div>
    </header>
    <div class="chenxi-stk-list" tabindex="0" role="region" aria-label="股票清單"></div>
    <footer class="chenxi-stk-summary">
      <p class="chenxi-stk-help">每回合結束，淨買賣量會推動股價（每 ${rules.volumeStepShares} 股 ${rules.volumeStepPct * 100}%，最多 ${rules.volumeCap * 100}%）。</p>
      <p class="chenxi-stk-totals"></p>
    </footer>
    <form method="dialog" class="chenxi-stk-close"><button autofocus>關閉</button></form>`;
  const list = dialog.querySelector<HTMLElement>(".chenxi-stk-list")!;
  const cash = dialog.querySelector(".chenxi-stk-cash")!;
  const fee = dialog.querySelector(".chenxi-stk-fee")!;
  const totals = dialog.querySelector(".chenxi-stk-totals")!;
  list.addEventListener("error", removeFailedStockIcon, true);

  function render() {
    const save = getSave();
    const rate = feeRate(stockJob(save));
    cash.textContent = `現金 ${money(save.cash)}`;
    fee.textContent =
      rate === 0
        ? "免手續費（程式設計師）"
        : rate === rules.feeRateAccountant
          ? `手續費 ${rate * 100}%（會計）`
          : `手續費 ${rate * 100}%`;
    totals.innerHTML = `<span>持股總市值 ${money(stockValue(save))}</span>
      <span>總資產（現金＋街區＋駐守靈獸＋股票）${money(totalAssets(save))}</span>`;
    list.innerHTML = stocks
      .map(({ id, name }) => {
        const entry = save.chenxi.stocks.market[id];
        const { price, previousClose, player, shadow, net } = entry;
        const changeInPrice = price - previousClose;
        const pct =
          Math.round((Math.abs(changeInPrice) * 1000) / previousClose) / 10;
        const direction =
          pct === 0 ? "flat" : changeInPrice > 0 ? "up" : "down";
        const change =
          direction === "flat"
            ? "－"
            : `${direction === "up" ? "▲" : "▼"}${pct.toFixed(1)}%`;
        const holder = majorityHolder(entry);
        const maximum = maxBuy(save, id);
        const netText = net > 0 ? `＋${net}` : net < 0 ? `−${-net}` : "0";
        const trade = (
          label: string,
          description: string,
          action: string,
          disabled: boolean,
        ) =>
          `<button type="button" data-action="${action}" aria-label="${description}" ${disabled ? "disabled" : ""}>${label}</button>`;
        const units = [rules.tradeUnit, rules.tradeUnit * 10];
        return `<article class="chenxi-stk-row" data-stock="${id}">
        <div class="chenxi-stk-quote" data-direction="${direction}">
          <span class="chenxi-stk-icon-slot">${stockIcon(id)}</span>
          <div><h3>${name}</h3><p><strong>${money(price)}</strong> <span class="chenxi-stk-change">${change}</span></p></div>
        </div>
        <div class="chenxi-stk-trend" data-direction="${direction}">${trendChart(name, entry)}</div>
        <div class="chenxi-stk-holdings">
          <p>你 ${player} 股（市值 ${money(player * price)}）</p>
          <p>影 ${shadow} 股・股池剩餘 ${remainingShares(entry)} 股</p>
          ${holder ? `<p><strong class="chenxi-stk-majority">${holder === "player" ? "你" : "影"}是大股東</strong> <small>這一區的過路費，10% 歸大股東</small></p>` : ""}
          <p class="chenxi-stk-net">本回合淨買賣 ${netText} 股</p>
        </div>
        <div class="chenxi-stk-trades">
          <div>${units.map((size) => trade(`＋${size}`, `買進 ${name} ${size} 股`, `buy-${size}`, maximum < size)).join("")}
          ${trade("最多", `最多買進 ${name}`, "max", !maximum)}</div>
          <div>${units.map((size) => trade(`－${size}`, `賣出 ${name} ${size} 股`, `sell-${size}`, player < size)).join("")}
          ${trade("全賣", `全賣 ${name}`, "all", !player)}</div>
        </div>
      </article>`;
      })
      .join("");
  }

  list.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "button[data-action]",
    );
    if (!button || button.disabled) return;
    const row = button.closest<HTMLElement>("[data-stock]")!;
    const id = stocks.find((stock) => stock.id === row.dataset.stock)!.id;
    const action = button.dataset.action!;
    const save = getSave();
    const updated =
      action === "max"
        ? buyStock(save, id, maxBuy(save, id))
        : action === "all"
          ? sellStock(save, id, save.chenxi.stocks.market[id].player)
          : (action.startsWith("buy-") ? buyStock : sellStock)(
              save,
              id,
              Number(action.split("-")[1]),
            );
    if (save === updated) return;
    const scroll = list.scrollTop;
    commit(updated);
    render();
    list.scrollTop = scroll;
    const replacement = list.querySelector<HTMLButtonElement>(
      `[data-stock="${id}"] [data-action="${action}"]:not(:disabled)`,
    );
    (replacement ?? list).focus({ preventScroll: true });
  });
  render();
  open();
  await closed;
}
