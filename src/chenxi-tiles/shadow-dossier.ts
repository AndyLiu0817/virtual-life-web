import { shadowDossier } from "../game/chenxi-rival";
import type { Save } from "../game/saves";
import { cityDialog, money } from "./dialog";
import "./shadow-intel.css";

export async function showShadowDossier(app: HTMLElement, save: Save) {
  if (!save.chenxi.shadow.active) return;
  const dossier = shadowDossier(save);
  const { dialog, closed, open } = cityDialog(
    app,
    "影的檔案",
    "chenxi-shadow-dossier",
  );
  const properties = dossier.properties.length
    ? dossier.properties
        .map(
          ({ name, level, invested }) =>
            `<li>${name}・Lv${level}・投入 ${money(invested)}</li>`,
        )
        .join("")
    : "<li>尚未持有街區</li>";
  const holdings = dossier.holdings.length
    ? dossier.holdings
        .map(
          ({ name, shares, price }) =>
            `<li>${name} ${shares} 股・現價 ${money(price)}</li>`,
        )
        .join("")
    : "<li>尚未持股</li>";
  const hand = dossier.handHidden
    ? `<p>地圖手牌 ${dossier.handCount} 張（未公開）</p>`
    : dossier.hand.length
      ? `<ul>${dossier.hand.map((name) => `<li>${name}</li>`).join("")}</ul>`
      : "<p>目前沒有地圖手牌</p>";
  dialog.innerHTML = `
    <header class="chenxi-a-header"><h2>影的檔案</h2>
      <form method="dialog"><button autofocus>關閉</button></form>
    </header>
    <div class="chenxi-shadow-dossier-body" tabindex="0">
      <p>個性：${dossier.personality}</p>
      <p>${dossier.intent ?? ""}</p>
      <p>現金 ${dossier.cashText}</p>
      <p>職業 ${dossier.jobTitle}（${dossier.job} Lv${dossier.jobLevel}）</p>
      <h3>街區</h3>
      <ul>${properties}</ul>
      <h3>持股</h3>
      <ul>${holdings}</ul>
      <h3>手牌</h3>
      ${hand}
    </div>`;
  open();
  await closed;
}
