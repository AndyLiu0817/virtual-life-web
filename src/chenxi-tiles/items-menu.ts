import { playEffect } from "../audio";
import { beastLabel, ownedBeasts } from "../game/beast-party";
import { heroGear, shopItems } from "../data/chenxi-economy";
import {
  beastGearByKey,
  equipBeast,
  equipHero,
  freeBeastGear,
  heroMaxHp,
  type GearLevel,
  type HeroGear,
} from "../game/chenxi-gear";
import { itemRestriction, mapItemIds, useMapItem } from "../game/chenxi-items";
import type { Save } from "../game/saves";
import { cityDialog } from "./dialog";
import { gearIcon, itemIcon, removeFailedGearIcon } from "./gear-icon";

export async function showItems(
  app: HTMLElement,
  getSave: () => Save,
  commit: (save: Save) => void,
) {
  const { dialog, closed, open } = cityDialog(app, "背包", "chenxi-a-bag");
  dialog.innerHTML = `<header class="chenxi-a-header"><div><h2>背包</h2><p aria-live="polite"></p></div>
    <form method="dialog"><button>關閉</button></form></header>
    <div class="chenxi-a-stock" tabindex="0" role="region" aria-label="背包內容"></div>`;
  const list = dialog.querySelector<HTMLElement>(".chenxi-a-stock")!;
  list.addEventListener("error", removeFailedGearIcon, true);
  let actions: ((save: Save) => Save)[] = [];
  const action = (
    label: string,
    apply: (save: Save) => Save,
    disabled = false,
  ) =>
    `<button data-action="${actions.push(apply) - 1}" ${disabled ? "disabled" : ""}>${label}</button>`;
  function render() {
    const save = getSave();
    const { items, gear } = save.chenxi.economy;
    const max = heroMaxHp(save);
    dialog.querySelector("header p")!.textContent =
      `主角 HP ${save.chenxi.hp ?? max}／${max}`;
    actions = [];
    list.innerHTML = `
      ${
        save.chenxi.quests?.fatherCharm
          ? `<section><h3>父親的護符</h3><article><strong>父親的護符</strong><p>魔王戰開場時，主力靈獸 HP 提高。無法使用或出售。</p></article></section>`
          : ""
      }
      <section><h3>回復道具</h3>${mapItemIds
        .map((id) => {
          const reason = itemRestriction(save, id);
          const icon = itemIcon(id);
          return `<article${icon ? ' class="has-icon"' : ""}>${icon}<strong>${shopItems[id].name} × ${items[id]}</strong>
          ${action(reason || "使用", (s) => useMapItem(s, id), !!reason)}</article>`;
        })
        .join("")}</section>
      <section><h3>主角裝備</h3>${
        (Object.keys(heroGear) as HeroGear[])
          .map((type) =>
            gear.hero[type]
              .map((level: GearLevel) => {
                const equipped = gear.equipped[type] === level;
                const icon = gearIcon(type, level);
                return `<article${icon ? ' class="has-icon"' : ""}>${icon}<strong>${heroGear[type].name} Lv${level}</strong>
            ${action(equipped ? "卸下" : "裝備", (s) => equipHero(s, type, equipped ? 0 : level))}</article>`;
              })
              .join(""),
          )
          .join("") || "<p>目前沒有主角裝備。</p>"
      }</section>
      <section><h3>靈獸裝備</h3>${
        ownedBeasts(save)
          .map(({ beast, where }) => {
            const location = {
              party: "隊伍",
              house: "靈獸之家",
              lot: "駐守靈獸",
            }[where];
            const gearRows = Object.entries(gear.beastOwned)
              .filter(([, count]) => count > 0)
              .map(([key, count]) => {
                const spec = beastGearByKey(key);
                if (!spec) return "";
                const equipped = gear.beastEquipped[beast.id] === key;
                const free = freeBeastGear(gear, key);
                const [type] = key.split("-");
                const icon = gearIcon(type, spec.level);
                return `<article${icon ? ' class="has-icon"' : ""}>${icon}<strong>${spec.name} Lv${spec.level}・持有 ${count}</strong>
              ${action(equipped ? "卸下" : free > 0 ? "裝備" : "已由其他靈獸裝備", (s) => equipBeast(s, beast.id, equipped ? null : key), !equipped && free <= 0)}</article>`;
              })
              .join("");
            return `<h4>${beastLabel(save, beast)} Lv${beast.level}・${location}</h4>${gearRows || "<p>目前沒有靈獸裝備。</p>"}`;
          })
          .join("") || "<p>目前沒有可以裝備的靈獸。</p>"
      }</section>`;
  }
  list.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "button[data-action]",
    );
    if (!button || button.disabled) return;
    const save = getSave();
    const updated = actions[Number(button.dataset.action)](save);
    if (updated === save) return;
    commit(updated);
    playEffect("event_good");
    render();
    const replacement = list.querySelector<HTMLButtonElement>(
      `[data-action="${button.dataset.action}"]:not(:disabled)`,
    );
    (replacement ?? list).focus({ preventScroll: true });
  });
  render();
  open();
  await closed;
}
