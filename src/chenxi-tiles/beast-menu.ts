import { beastSprite, spriteMarkup, spriteSizing } from "../battle-art";
import {
  beastGrowth,
  beastStatKeys,
  beastStatLabels,
} from "../data/beast-growth";
import { beastSkillEffects } from "../data/beast-skill-effects";
import { battleTuning } from "../data/battle-tuning";
import { beastRank, elementColors, hasEvolution } from "../data/beasts";
import { beastXpRequired, type ActiveBeast } from "../game/beast-growth";
import { beastGearByKey, equippedBeastStats } from "../game/chenxi-gear";
import type { Save } from "../game/saves";
import { cityDialog } from "./dialog";
import "../beast-growth.css";

function beastCard(save: Save, { species, level, xp }: ActiveBeast) {
  const stats = equippedBeastStats(save, species, level);
  const sprite = beastSprite(stats.name)!;
  const rank = beastRank(level, species);
  const maxLevel = level === battleTuning.maxBeastLevel;
  const required = beastXpRequired(level);
  const nextEvolution = beastGrowth.evolveLevels[rank];
  const gear = beastGearByKey(save.chenxi.economy.gear.beastEquipped[species]);
  const effects = (
    beastSkillEffects[species as keyof typeof beastSkillEffects] ?? []
  )
    .map((effect, index) => {
      const stage = beastGrowth.evolveLevels[index];
      return `<li class="beast-card-effect"${rank <= index ? " data-locked" : ""}>Lv${stage} 進化後：${effect}（魔王戰才會生效）</li>`;
    })
    .join("");
  return `<article class="beast-card" style="--element:${elementColors[stats.element]}">
    <div class="beast-card-portrait"><div ${spriteSizing(sprite)}>${spriteMarkup(sprite, "ally")}</div></div>
    <div class="beast-card-header">
      <h3>${stats.name} <span class="beast-card-element">${stats.element}</span></h3>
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

export async function showBeastMenu(app: HTMLElement, save: Save) {
  const { dialog, closed, open } = cityDialog(
    app,
    "靈獸",
    "chenxi-a-bag beast-page",
  );
  dialog.innerHTML = `<header class="chenxi-a-header"><h2>靈獸</h2>
    <form method="dialog"><button type="submit" autofocus>關閉</button></form></header>
    <div class="chenxi-a-stock beast-page-content" tabindex="0" role="region" aria-label="靈獸狀態">
    ${save.chenxi.beast ? beastCard(save, save.chenxi.beast) : "<p>還沒有靈獸</p>"}
    </div>`;
  open();
  await closed;
}
