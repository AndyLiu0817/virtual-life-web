import { gradeBadge } from "../../card-grade-view";
import {
  mapCards,
  mapCardCategories,
  type MapCardCategory,
} from "../../data/map-cards";
import { mapCardThumbnail } from "../../map-card-face";
import { playEffect } from "../../audio";
import { cardThumbnail, removeFailedCardImage } from "../../battle-card-face";
import { cardSummary } from "../../battle-view";
import { beastGear, heroGear, shopItems } from "../../data/chenxi-economy";
import {
  availableToSell,
  buyPrice,
  buyProduct,
  drawShopCards,
  drawShopMapCards,
  gearStock,
  originalPrice,
  purchaseRestriction,
  quantity,
  recoveryStock,
  sellPrice,
  sellProduct,
  type Product,
} from "../../game/chenxi-shop";
import { cityDialog, money } from "../dialog";
import { gearIcon, itemIcon, removeFailedGearIcon } from "../gear-icon";
import { shopClerkPortrait } from "../npc-art";
import type { ChenxiTileHandler } from "../registry";

function productInfo(product: Product) {
  if (product.kind === "card")
    return `<div class="chenxi-a-product has-icon" data-card-id="${product.id}">${cardThumbnail(product.id)}${cardSummary(product.id)}</div>`;
  if (product.kind === "mapCard") {
    const { name, grade, description } = mapCards[product.id];
    return `<div class="chenxi-a-product has-icon" data-map-card-id="${product.id}">${mapCardThumbnail(product.id)}<strong class="map-title-row">${name}${gradeBadge(grade)}</strong><span>${description}</span></div>`;
  }
  if (product.kind === "heal") {
    const item = shopItems[product.id];
    const detail =
      "heal" in item
        ? item.heal === 1
          ? "主角回滿 HP"
          : `主角回復 ${Math.round(item.heal * 100)}% 最大 HP`
        : `體能 ＋${item.fitness}，每回合限 ${item.perTurn} 瓶`;
    const icon = itemIcon(product.id);
    return `<div class="chenxi-a-product${icon ? " has-icon" : ""}">${icon}<strong>${item.name}</strong><span>${detail}</span></div>`;
  }
  const spec =
    product.kind === "heroGear" ? heroGear[product.id] : beastGear[product.id];
  const effect =
    "label" in spec
      ? spec.label
      : product.id === "weapon"
        ? "主角攻擊"
        : "主角防禦與最大 HP";
  const icon = gearIcon(product.id, product.level);
  return `<div class="chenxi-a-product${icon ? " has-icon" : ""}">${icon}<strong>${spec.name} Lv${product.level}</strong><span>${effect} ＋${Math.round(spec.levels[product.level - 1].bonus * 100)}%</span></div>`;
}

export default {
  kind: "shop",
  async play({ app, getSave, commit }) {
    const { dialog, closed, open } = cityDialog(
      app,
      "晨曦道具店",
      "chenxi-a-shop",
    );
    const visit = { ...getSave().chenxi.economy.gear.highestPurchased };
    const tabs = ["回復道具", "裝備", "戰鬥卡", "地圖卡"];
    const shelves: Product[][] = [
      recoveryStock,
      [...gearStock].sort(
        (a, b) => ("level" in a ? a.level : 0) - ("level" in b ? b.level : 0),
      ),
      drawShopCards().map((id) => ({ kind: "card", id })),
      drawShopMapCards().map((id) => ({ kind: "mapCard", id })),
    ];
    let tab = 0;
    let selling = false;
    let category: MapCardCategory | "全部" = "全部";
    let products: Product[] = [];
    dialog.innerHTML = `<header class="chenxi-a-header"><div class="chenxi-shop-heading"><div><h2>晨曦道具店</h2><p class="chenxi-a-cash" aria-live="polite"></p></div></div>
      <div class="chenxi-a-buttons"><button data-sell>賣出</button><form method="dialog"><button>離開</button></form></div></header>
      <nav aria-label="商品分類">${tabs.map((name, i) => `<button data-tab="${i}">${name}</button>`).join("")}</nav>
      <div class="chenxi-a-stock" tabindex="0" role="region" aria-label="商品清單"></div>`;
    const clerkUrl = shopClerkPortrait();
    if (clerkUrl) {
      const clerk = document.createElement("img");
      clerk.className = "chenxi-shop-clerk";
      clerk.alt = "";
      clerk.setAttribute("aria-hidden", "true");
      clerk.decoding = "async";
      clerk.addEventListener("error", () => clerk.remove(), { once: true });
      clerk.src = clerkUrl;
      dialog.querySelector(".chenxi-shop-heading")!.prepend(clerk);
    }
    const stock = dialog.querySelector<HTMLElement>(".chenxi-a-stock")!;
    stock.addEventListener("error", removeFailedGearIcon, true);
    stock.addEventListener("error", removeFailedCardImage, true);
    const sellButton = dialog.querySelector<HTMLButtonElement>("[data-sell]")!;
    const nav = dialog.querySelector("nav")!;

    function render() {
      const save = getSave();
      dialog.querySelector(".chenxi-a-cash")!.textContent =
        `現金 ${money(save.cash)}`;
      sellButton.textContent = selling ? "回到商品" : "賣出";
      nav.hidden = selling;
      nav
        .querySelectorAll("button")
        .forEach((button, index) =>
          button.setAttribute("aria-pressed", String(index === tab)),
        );
      products = selling
        ? gearStock.filter((product) => availableToSell(save, product) > 0)
        : shelves[tab].filter(
            (product) =>
              product.kind !== "mapCard" ||
              category === "全部" ||
              mapCards[product.id].category === category,
          );
      const filtering = !selling && tab === 3;
      const filters = filtering
        ? `<div class="chenxi-shop-filters" aria-label="地圖卡類別">${[
            "全部",
            ...mapCardCategories,
          ]
            .map(
              (value) =>
                `<button data-map-filter="${value}" aria-pressed="${value === category}">${value}</button>`,
            )
            .join("")}</div>`
        : "";
      stock.innerHTML =
        filters +
        (products
          .map((product, index) => {
            const original = originalPrice(product)!;
            const price = buyPrice(save.chenxi.job, product)!;
            const reason = selling
              ? ""
              : purchaseRestriction(save, product, visit);
            const priceText = selling
              ? `賣回 ${money(sellPrice(original))}`
              : price === original
                ? money(original)
                : `<s>${money(original)}</s> 折扣價 ${money(price)}`;
            return `<article>${productInfo(product)}
          <div>${priceText}・持有 ${quantity(save, product)}</div>
          <button data-product="${index}" ${reason ? "disabled" : ""}>${reason || (selling ? "賣出" : "購買")}</button></article>`;
          })
          .join("") ||
          (filtering
            ? "<p>這個類別目前沒有上架商品</p>"
            : "<p>目前沒有可賣回的裝備。</p>"));
    }

    dialog.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement).closest("button");
      if (!button) return;
      if (button === sellButton || button.dataset.tab !== undefined) {
        selling = button === sellButton ? !selling : false;
        if (button.dataset.tab !== undefined) tab = Number(button.dataset.tab);
        stock.scrollTop = 0;
        render();
        nav
          .querySelector('[aria-pressed="true"]')
          ?.scrollIntoView({ block: "nearest", inline: "nearest" });
      } else if (button.dataset.mapFilter) {
        category = button.dataset.mapFilter as typeof category;
        stock.scrollTop = 0;
        render();
        stock
          .querySelector<HTMLButtonElement>(
            '[data-map-filter][aria-pressed="true"]',
          )
          ?.focus({ preventScroll: true });
      } else if (button.dataset.product !== undefined) {
        const save = getSave();
        const product = products[Number(button.dataset.product)];
        const updated = selling
          ? sellProduct(save, product)
          : buyProduct(save, product, visit);
        if (updated === save) return;
        commit(updated);
        playEffect("event_good");
        render();
        stock
          .querySelector<HTMLButtonElement>(
            `[data-product="${button.dataset.product}"]:not(:disabled)`,
          )
          ?.focus({ preventScroll: true });
        if (!dialog.contains(document.activeElement))
          stock.focus({ preventScroll: true });
      }
    });
    render();
    open();
    await closed;
  },
} satisfies ChenxiTileHandler;
