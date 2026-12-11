import { playEffect } from "../audio";
import { beastSprite, spriteMarkup, spriteSizing } from "../battle-art";
import { partyTuning } from "../data/beast-party";
import { beastStats, elementColors, type BeastId } from "../data/beasts";
import { bossTuning } from "../data/boss-tuning";
import { captureRate, rollCapture } from "../game/beast-capture";
import { getParty } from "../game/beast-party";
import type { Save } from "../game/saves";
import { cityDialog } from "./dialog";
import "./beast-party.css";

export async function offerCapture(
  app: HTMLElement,
  save: Save,
  species: BeastId,
  level: number,
  commit: (save: Save) => void,
  random = Math.random,
) {
  const { name, element } = beastStats(species, level);
  const sprite = beastSprite(name);
  const count = getParty(save.chenxi).length;
  const { maxParty } = partyTuning;
  const { dialog, open, closed } = cityDialog(app, "收服靈獸", "beast-capture");
  dialog.style.setProperty("--element", elementColors[element]);
  dialog.addEventListener("cancel", (event) => event.preventDefault());
  dialog.innerHTML = `<h2>發現可以收服的靈獸</h2>
    <div class="beast-card-portrait beast-capture-portrait">${sprite ? `<div ${spriteSizing(sprite)}>${spriteMarkup(sprite, "ally")}</div>` : ""}</div>
    <p class="beast-capture-name"><strong>${name} Lv${level}</strong> <span class="beast-card-element">${element}</span></p>
    <div class="beast-capture-copy" aria-live="polite"><p>收服機率 ${Math.round(captureRate(save) * 100)}%</p>
    ${save.chenxi.job === partyTuning.researcherJob ? "<p>研究員加成 +10%</p>" : ""}
    <p>隊伍 ${count}/${maxParty}</p>
    ${count >= maxParty ? "<p>隊伍已滿，收服後會送到靈獸之家</p>" : ""}</div>
    <div class="beast-capture-actions"><button type="button" data-attempt autofocus>嘗試收服</button><button type="button" data-release>放過牠</button></div>`;
  dialog.querySelector<HTMLButtonElement>("[data-release]")!.onclick = () =>
    dialog.close();
  dialog.querySelector<HTMLButtonElement>("[data-attempt]")!.onclick = () => {
    const result = rollCapture(save, species, level, random);
    if (result.captured) commit(result.save);
    dialog.querySelector("h2")!.textContent = result.captured
      ? "收服成功！"
      : "沒能收服";
    const label = `${name} Lv${result.beast?.level ?? level}`;
    dialog.querySelector(".beast-capture-copy")!.textContent = !result.captured
      ? `${name} 掙脫逃走了……`
      : result.destination === "party"
        ? `${label} 加入了隊伍（${count + 1}/${maxParty}）。`
        : `${count >= maxParty ? `隊伍已滿（${maxParty}/${maxParty}），` : ""}${label} 已送到靈獸之家。`;
    const burst = document.createElement("div");
    burst.className = "beast-capture-burst";
    burst.dataset.result = result.captured ? "success" : "fail";
    burst.setAttribute("aria-hidden", "true");
    dialog.querySelector(".beast-capture-portrait")!.prepend(burst);
    const actions = dialog.querySelector(".beast-capture-actions")!;
    actions.innerHTML = '<button type="button">確定</button>';
    const confirm = actions.querySelector("button")!;
    confirm.onclick = () => dialog.close();
    confirm.focus();
    try {
      playEffect(
        result.captured ? bossTuning.audio.capture : bossTuning.audio.miss,
      );
    } catch {
      // Keep the capture result available if audio playback is unavailable.
    }
  };
  open();
  await closed;
}
