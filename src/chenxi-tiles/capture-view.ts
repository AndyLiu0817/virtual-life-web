import { playEffect } from "../audio";
import { beastSprite, spriteMarkup, spriteSizing } from "../battle-art";
import { partyTuning } from "../data/beast-party";
import { beastStats, elementColors, type BeastId } from "../data/beasts";
import { chenxiMoney } from "../data/chenxi-story";
import { bossTuning } from "../data/boss-tuning";
import { encounterCaptureRate, rollCapture } from "../game/beast-capture";
import { holdsJob } from "../game/chenxi-perks";
import { getParty } from "../game/beast-party";
import type {
  captureShadowGuardian,
  GuardianSpec,
} from "../game/chenxi-guardians";
import type { Save } from "../game/saves";
import { cityDialog } from "./dialog";
import "./beast-party.css";

function beastCaptureDialog(
  app: HTMLElement,
  title: string,
  species: BeastId,
  level: number,
) {
  const { name, element } = beastStats(species, level);
  const sprite = beastSprite(name);
  const view = cityDialog(app, title, "beast-capture");
  view.dialog.style.setProperty("--element", elementColors[element]);
  const portrait = `<div class="beast-card-portrait beast-capture-portrait">${sprite ? `<div ${spriteSizing(sprite)}>${spriteMarkup(sprite, "ally")}</div>` : ""}</div>
    <p class="beast-capture-name"><strong>${name} Lv${level}</strong> <span class="beast-card-element">${element}</span></p>`;
  return { ...view, name, portrait };
}

function captureFeedback(dialog: HTMLDialogElement, captured: boolean) {
  const burst = document.createElement("div");
  burst.className = "beast-capture-burst";
  burst.dataset.result = captured ? "success" : "fail";
  burst.setAttribute("aria-hidden", "true");
  dialog.querySelector(".beast-capture-portrait")!.prepend(burst);
  try {
    playEffect(captured ? bossTuning.audio.capture : bossTuning.audio.miss);
  } catch {
    // Keep the capture result available if audio playback is unavailable.
  }
}

export async function offerCapture(
  app: HTMLElement,
  save: Save,
  species: BeastId,
  level: number,
  commit: (save: Save) => void,
  random = Math.random,
) {
  const count = getParty(save.chenxi).length;
  const { maxParty } = partyTuning;
  const { dialog, open, closed, name, portrait } = beastCaptureDialog(
    app,
    "收服靈獸",
    species,
    level,
  );
  dialog.addEventListener("cancel", (event) => event.preventDefault());
  dialog.innerHTML = `<h2>發現可以收服的靈獸</h2>
    ${portrait}
    <div class="beast-capture-copy" aria-live="polite"><p>收服機率 ${Math.round(encounterCaptureRate(save, species) * 100)}%</p>
    ${species !== "xishu" && holdsJob(save, partyTuning.researcherJob) ? "<p>研究員加成 +10%</p>" : ""}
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
    const actions = dialog.querySelector(".beast-capture-actions")!;
    actions.innerHTML = '<button type="button">確定</button>';
    const confirm = actions.querySelector("button")!;
    confirm.onclick = () => dialog.close();
    confirm.focus();
    captureFeedback(dialog, result.captured);
  };
  open();
  await closed;
}

export async function offerGuardianChallenge(
  app: HTMLElement,
  title: string,
  price: number | null,
  { species, level }: GuardianSpec,
) {
  const { dialog, open, closed, portrait } = beastCaptureDialog(
    app,
    title,
    species,
    level,
  );
  dialog.innerHTML = `<h2>${title}</h2>
    ${price === null ? "" : `<p>購買需要 ${chenxiMoney(price)}</p>`}
    ${portrait}
    <p>${price === null ? "打贏就能取得街區與駐守靈獸。" : "打贏後有機會收服守護靈獸，並可免費佔領或購買這塊街區。"}</p>
    <form method="dialog" class="beast-capture-actions">
      <button value="challenge" autofocus>${price === null ? "挑戰駐守靈獸" : "挑戰守衛靈獸"}</button>
      <button>${price === null ? "付過路費" : "先不挑戰"}</button>
    </form>`;
  open();
  await closed;
  return dialog.returnValue === "challenge";
}

export async function showGuardianCapture(
  app: HTMLElement,
  guardian: GuardianSpec,
  capture: NonNullable<ReturnType<typeof captureShadowGuardian>>,
) {
  const title = "擊敗守衛靈獸！";
  const { species, level } = guardian;
  const { dialog, open, closed, name, portrait } = beastCaptureDialog(
    app,
    title,
    species,
    level,
  );
  const count = getParty(capture.save.chenxi).length;
  const { maxParty } = partyTuning;
  const label = `${name} Lv${level}`;
  const detail =
    capture.destination === "party"
      ? `${label} 加入了隊伍（${count}/${maxParty}）。`
      : `${count >= maxParty ? `隊伍已滿（${maxParty}/${maxParty}），` : ""}${label} 已送往靈獸之家。`;
  dialog.addEventListener("cancel", (event) => event.preventDefault());
  dialog.innerHTML = `<h2>${title}</h2>
    ${portrait}
    <p class="beast-capture-copy">${detail}</p>
    <form method="dialog" class="beast-capture-actions">
      <button autofocus>確定</button>
    </form>`;
  open();
  captureFeedback(dialog, true);
  await closed;
}
