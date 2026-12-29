import { chenxiRival } from "../data/chenxi-rival";
import { chenxiMoney } from "../data/chenxi-story";
import "./shadow-intel.css";

let toast: HTMLElement | undefined;
let hideTimer = 0;

export function showStockNewsToast(
  text: string,
  before: number,
  after: number,
) {
  toast?.remove();
  window.clearTimeout(hideTimer);
  toast = document.createElement("div");
  toast.className = "chenxi-stock-news";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  const direction = after >= before ? "漲" : "跌";
  toast.textContent = `股市快訊：${text}（${chenxiMoney(before)} → ${chenxiMoney(after)}，${direction}）`;
  document.body.append(toast);
  hideTimer = window.setTimeout(() => {
    toast?.remove();
    toast = undefined;
  }, chenxiRival.newsToastMs);
}
