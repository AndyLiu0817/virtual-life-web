import { playEffect } from "../audio";
import { partyTuning } from "../data/beast-party";
import { districtLabel } from "../data/chenxi-board";
import {
  beastLabel,
  getParty,
  joinParty,
  moveToHouse,
  ownedBeasts,
  setLead,
  swapIntoParty,
} from "../game/beast-party";
import type { StoredBeast } from "../game/beast-party-schema";
import "./beast-party.css";
import { beastSprite, spriteMarkup, spriteSizing } from "../battle-art";
import {
  beastGrowth,
  beastStatKeys,
  beastStatLabels,
} from "../data/beast-growth";
import { beastSkillEffects } from "../data/beast-skill-effects";
import { battleTuning } from "../data/battle-tuning";
import {
  beastRank,
  elementColors,
  hasEvolution,
  isBeastId,
  isPlayerBeast,
} from "../data/beasts";
import { beastXpRequired } from "../game/beast-growth";
import {
  beastGearByKey,
  equipBeast,
  equippedBeastStats,
  freeBeastGear,
} from "../game/chenxi-gear";
import type { Save } from "../game/saves";
import { cityChoice, cityDialog } from "./dialog";
import "../beast-growth.css";

function beastCard(
  save: Save,
  beast: StoredBeast,
  badge: string,
  actions: string,
) {
  const { id, species, level, xp } = beast;
  const article = `<article class="beast-card" data-beast-id="${id}"`;
  if (!isBeastId(species))
    return `${article}><h3>靈獸 Lv${level}</h3>${badge}${actions}</article>`;
  const stats = equippedBeastStats(save, { id, species, level });
  const sprite = beastSprite(stats.name)!;
  const rank = beastRank(level, species);
  const maxLevel = level === battleTuning.maxBeastLevel;
  const required = beastXpRequired(level);
  const nextEvolution = beastGrowth.evolveLevels[rank];
  const gear = beastGearByKey(save.chenxi.economy.gear.beastEquipped[id]);
  const effects = (
    beastSkillEffects[species as keyof typeof beastSkillEffects] ?? []
  )
    .map((effect, index) => {
      const stage = beastGrowth.evolveLevels[index];
      return `<li class="beast-card-effect"${rank <= index ? " data-locked" : ""}>Lv${stage} 進化後：${effect}（魔王戰才會生效）</li>`;
    })
    .join("");
  return `${article} style="--element:${elementColors[stats.element]}">
    <div class="beast-card-portrait"><div ${spriteSizing(sprite)}>${spriteMarkup(sprite, "ally")}</div></div>
    <div class="beast-card-header">
      ${badge}
      <h3>${beastLabel(save, beast)} <span class="beast-card-element">${stats.element}</span></h3>
      <p class="beast-card-meta">第 ${rank + 1} 段・${stats.name} ／ ${stats.role}</p>
      <p><strong>Lv${level}</strong>　${maxLevel ? "已滿級" : `經驗 ${xp}／${required}`}</p>
      ${maxLevel ? "" : `<progress aria-label="升級經驗" value="${xp}" max="${required}"></progress>`}
      ${
        hasEvolution(species)
          ? `<p class="beast-card-evolution">${
              nextEvolution === undefined
                ? "已進化到最終型態"
                : `Lv${nextEvolution} 進化成 ${stats.names[rank + 1]}（還差 ${nextEvolution - level} 級）`
            }</p>`
          : ""
      }
    </div>
    ${actions}
    <dl aria-label="四維">${beastStatKeys
      .map(
        (key) =>
          `<div><dt>${beastStatLabels[key]}${
            beastGrowth.strong[species].includes(key)
              ? ' <span class="beast-strong">強項</span>'
              : ""
          }</dt><dd>${stats[key]}</dd></div>`,
      )
      .join("")}</dl>
    <section class="beast-card-moves" aria-label="招式">
      <h4>招式</h4>
      <ul>${[stats.basic, stats.skill]
        .map(
          ({ name, powers }, index) =>
            `<li><strong>${name}</strong><span>${index === 0 ? "普通技" : "屬性技"}・威力 ${powers[rank].toFixed(1)}×${
              powers[rank + 1] === undefined
                ? ""
                : `（下一段 ${powers[rank + 1].toFixed(1)}×）`
            }</span>${index === 1 ? `<ul class="beast-card-effects">${effects}</ul>` : ""}</li>`,
        )
        .join("")}</ul>
    </section>
    <p class="beast-card-gear"><strong>目前裝備</strong>　${gear ? `${gear.name} Lv${gear.level}` : "未裝備"}</p>
  </article>`;
}

async function chooseBeastGear(
  app: HTMLElement,
  save: Save,
  beast: StoredBeast,
) {
  const { gear } = save.chenxi.economy;
  const current = gear.beastEquipped[beast.id];
  const equipped = beastGearByKey(current);
  const available = Object.entries(gear.beastOwned).flatMap(([key, count]) => {
    const spec = beastGearByKey(key);
    if (!spec || count <= 0) return [];
    const disabled = current !== key && freeBeastGear(gear, key) <= 0;
    return [
      {
        key,
        disabled,
        label: `${spec.name} Lv${spec.level}（${beastStatLabels[spec.stat]} +${Math.round(spec.bonus * 100)}%）${disabled ? "（已由其他靈獸裝備）" : ""}`,
      },
    ];
  });
  const choices = [
    ...(equipped
      ? [{ key: null, label: `卸下 ${equipped.name} Lv${equipped.level}` }]
      : []),
    ...available,
  ];
  const detail = !available.length
    ? "還沒有靈獸裝備，可以到道具店購買。"
    : equipped
      ? `目前裝備：${equipped.name} Lv${equipped.level}`
      : "目前沒有裝備";
  const selected = await cityChoice(
    app,
    `${beastLabel(save, beast)} 的裝備`,
    detail,
    [...choices, { label: "返回" }],
  );
  return choices[selected]?.key;
}

async function choosePartyReplacement(app: HTMLElement, save: Save) {
  const party = getParty(save.chenxi);
  const selected = await cityChoice(
    app,
    "選擇要替換的隊員",
    "隊伍已滿。選一名隊員移至靈獸之家，讓這隻靈獸加入戰鬥隊伍。",
    [
      ...party.map((member, index) => ({
        label: `${beastLabel(save, member)} Lv${member.level}${index === 0 ? "・主力" : ""}`,
      })),
      { label: "返回" },
    ],
  );
  return selected >= 0 && selected < party.length
    ? party[selected].id
    : undefined;
}

export async function showBeastMenu(
  app: HTMLElement,
  source: Save | (() => Save),
  commit?: (save: Save) => void,
) {
  const getSave = typeof source === "function" ? source : () => source;
  const editable = typeof source === "function" && !!commit;
  const { dialog, closed, open } = cityDialog(
    app,
    "靈獸",
    "chenxi-a-bag beast-page",
  );
  dialog.innerHTML = `<header class="chenxi-a-header"><h2>靈獸</h2>
    <form method="dialog"><button type="submit" autofocus>關閉</button></form></header>
    <div class="beast-party-navigation"><div class="beast-party-tabs" role="tablist" aria-label="靈獸位置" hidden>
      <button type="button" role="tab" id="beast-party-tab" aria-controls="beast-party-panel" data-tab="party"></button>
      <button type="button" role="tab" id="beast-house-tab" aria-controls="beast-party-panel" data-tab="house"></button>
    </div>
    <p class="beast-party-status" aria-live="polite"></p></div>
    <div class="chenxi-a-stock beast-page-content" id="beast-party-panel" tabindex="0" role="tabpanel"></div>`;
  const tabs = dialog.querySelector<HTMLElement>("[role=tablist]")!;
  const panel = dialog.querySelector<HTMLElement>("[role=tabpanel]")!;
  const status = dialog.querySelector<HTMLElement>("[aria-live]")!;
  let tab: "party" | "house" = "party";
  const { maxParty } = partyTuning;
  const buttons = Array.from(tabs.querySelectorAll("button"));
  const action = (name: string, label: string, disabled = false) =>
    `<button type="button" data-action="${name}"${disabled ? " disabled" : ""}>${label}</button>`;

  function render() {
    const save = getSave();
    const party = getParty(save.chenxi);
    const owned = ownedBeasts(save);
    const house = owned.filter(({ where }) => where !== "party");
    tabs.hidden = !owned.length;
    buttons[0].textContent = `隊伍（${party.length}/${maxParty}）`;
    buttons[1].textContent = `靈獸之家（${house.length}）`;
    for (const button of buttons) {
      const selected = button.dataset.tab === tab;
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
      if (selected) panel.setAttribute("aria-labelledby", button.id);
    }
    if (!owned.length) {
      panel.removeAttribute("aria-labelledby");
      panel.innerHTML = "<p>還沒有靈獸</p>";
      return;
    }
    const locked = !!save.chenxi.boss.battle;
    const cards =
      tab === "party" ? owned.filter(({ where }) => where === "party") : house;
    panel.innerHTML =
      cards
        .map(({ beast, where, tile }, index) => {
          const lead = where === "party" && index === 0;
          const lot = where === "lot";
          const badge = lead
            ? '<span class="beast-badge-lead">主力</span>'
            : lot
              ? `<span class="beast-badge-lot">駐守：${districtLabel(tile!)}</span>`
              : "";
          const buttons =
            where === "party"
              ? `${lead ? "" : action("lead", "設為主力", locked)}${action("gear", "裝備")}
          ${action("house", "移至靈獸之家", locked || party.length <= 1)}
          ${party.length <= 1 ? "<small>隊伍至少要有 1 隻</small>" : ""}`
              : `${
                  lot
                    ? ""
                    : action(
                        "join",
                        party.length >= maxParty && locked
                          ? "隊伍已滿"
                          : "加入隊伍",
                        !isPlayerBeast(beast.species) ||
                          (party.length >= maxParty && locked),
                      )
                }
          ${action("gear", "裝備")}
          ${
            !lot && party.length >= maxParty && !locked
              ? "<small>隊伍已滿，加入時可替換一名隊員</small>"
              : ""
          }`;
          return beastCard(
            save,
            beast,
            badge,
            `${lot ? '<p class="beast-lot-note">停在該街區時可以更換駐守靈獸</p>' : ""}
        ${editable ? `<div class="beast-card-actions">${buttons}</div>` : ""}`,
          );
        })
        .join("") ||
      (tab === "house"
        ? "<p>靈獸之家還是空的。收服的靈獸在隊伍滿 5 隻後會送到這裡。</p>"
        : "<p>還沒有靈獸</p>");
  }

  function selectTab(button: HTMLButtonElement) {
    tab = button.dataset.tab === "house" ? "house" : "party";
    render();
    panel.scrollTop = 0;
    button.focus();
  }
  buttons.forEach((button) => (button.onclick = () => selectTab(button)));
  tabs.onkeydown = (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    selectTab(
      buttons[
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? 1
            : tab === "party"
              ? 1
              : 0
      ],
    );
  };

  panel.onclick = async (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "button[data-action]",
    );
    const id = button?.closest<HTMLElement>("[data-beast-id]")?.dataset.beastId;
    if (!button || button.disabled || !id || !commit) return;
    const save = getSave();
    const beast = ownedBeasts(save).find(({ beast }) => beast.id === id)?.beast;
    if (!beast) return;
    const name = beastLabel(save, beast);
    const key = button.dataset.action;
    let updated = save;
    switch (key) {
      case "lead":
        updated = setLead(save, id);
        status.textContent = `已將 ${name} 設為主力`;
        break;
      case "house":
        updated = moveToHouse(save, id);
        status.textContent = `已將 ${name} 移至靈獸之家`;
        break;
      case "join": {
        const party = getParty(save.chenxi);
        if (party.length >= maxParty) {
          const outgoingId = await choosePartyReplacement(app, save);
          if (!outgoingId) return;
          const outgoing = party.find((member) => member.id === outgoingId);
          updated = swapIntoParty(getSave(), id, outgoingId);
          if (updated !== getSave() && outgoing)
            status.textContent = `${name} 已加入隊伍，${beastLabel(save, outgoing)} 已移至靈獸之家`;
        } else {
          updated = joinParty(save, id);
          status.textContent = `${name} 已加入隊伍`;
        }
        break;
      }
      case "gear": {
        const selected = await chooseBeastGear(app, save, beast);
        if (selected === undefined) return;
        updated = equipBeast(getSave(), id, selected);
        if (updated !== getSave()) status.textContent = `${name} 的裝備已更新`;
        break;
      }
    }
    if (updated === getSave()) return;
    const scroll = panel.scrollTop;
    commit(updated);
    playEffect("event_good");
    render();
    panel.scrollTop = scroll;
    const replacement = panel.querySelector<HTMLButtonElement>(
      `[data-beast-id="${id}"] [data-action="${key}"]:not(:disabled)`,
    );
    (replacement ?? panel).focus({ preventScroll: true });
  };
  render();
  open();
  await closed;
}
