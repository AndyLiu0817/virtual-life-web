import {
  availableQuests,
  acceptQuest,
  activeQuestLines,
  evaluateQuests,
  questRewardPreview,
  remainingTurns,
} from "../game/chenxi-quests";
import { questById, questTuning } from "../data/chenxi-quests";
import { fatherChainScenes } from "../data/chenxi-quest-script";
import { scriptVars } from "../game/chenxi-story";
import type { Save } from "../game/saves";
import { cityDialog } from "./dialog";
import { playScript } from "./script-player";
import "./quest-board.css";

type Prompt = (
  title: string,
  detail?: string,
  choices?: string[],
  cancel?: "block" | "decline",
) => Promise<number>;

export async function playQuestScenes(
  app: HTMLElement,
  save: Save,
  scenes: readonly (typeof fatherChainScenes)[keyof typeof fatherChainScenes][],
) {
  const vars = scriptVars(save);
  for (const scene of scenes) await playScript(app, scene, vars);
}

export async function showQuestBoard(
  app: HTMLElement,
  getSave: () => Save,
  commit: (save: Save) => void,
  prompt: Prompt,
  { offer = false }: { offer?: boolean } = {},
) {
  const save = getSave();
  const offers = availableQuests(save);
  if (offer && !offers.length && !save.chenxi.quests.active.length) return;

  const { dialog, closed, open } = cityDialog(
    app,
    "委託看板",
    "chenxi-quest-board",
  );
  dialog.innerHTML = `<header class="chenxi-a-header"><div><h2>委託看板</h2><p></p></div>
    <form method="dialog"><button value="close">${offer ? "先不接" : "關閉"}</button></form></header>
    <div class="chenxi-quest-list" tabindex="0"></div>`;
  const list = dialog.querySelector<HTMLElement>(".chenxi-quest-list")!;
  const render = () => {
    const current = getSave();
    dialog.querySelector("header p")!.textContent =
      `進行中 ${current.chenxi.quests.active.length}／${questTuning.maxActive}　已完成 ${current.chenxi.quests.completed.length}`;
    const active = current.chenxi.quests.active
      .map((item) => {
        const quest = questById.get(item.id);
        return `<article class="chenxi-quest-card" data-active="${item.id}">
          <strong>${quest?.title ?? item.id}</strong>
          <p>${quest?.detail ?? ""}</p>
          <p>剩餘 ${remainingTurns(current, item)} 回　獎勵：${quest ? questRewardPreview(quest) : ""}</p>
        </article>`;
      })
      .join("");
    const available = availableQuests(current)
      .map(
        (quest) => `<article class="chenxi-quest-card" data-offer="${quest.id}">
          <strong>${quest.chain ? "父親線索・" : ""}${quest.title}</strong>
          <p>${quest.detail}</p>
          <p>獎勵：${questRewardPreview(quest)}</p>
          <button type="button" data-accept="${quest.id}">接下委託</button>
        </article>`,
      )
      .join("");
    list.innerHTML = `${
      active
        ? `<section><h3>進行中</h3>${active}</section>`
        : "<section><h3>進行中</h3><p>目前沒有接下的委託。</p></section>"
    }${
      available
        ? `<section><h3>可接委託</h3>${available}</section>`
        : `<section><h3>可接委託</h3><p>${
            current.chenxi.quests.active.length >= questTuning.maxActive
              ? "同時最多兩張委託，先完成或等逾期後再接。"
              : "目前沒有新的委託。"
          }</p></section>`
    }`;
  };
  let acceptedChain = false;
  list.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "[data-accept]",
    );
    if (!button) return;
    const id = button.dataset.accept!;
    const before = getSave();
    const next = acceptQuest(before, id);
    commit(evaluateQuests(next).save);
    if (id === "father-return" && next !== before) acceptedChain = true;
    render();
  });
  render();
  open();
  await closed;
  if (acceptedChain)
    await playScript(app, fatherChainScenes.offer, scriptVars(getSave()));
  const lines = activeQuestLines(getSave());
  if (!offer && lines.length) await prompt("委託進行中", lines.join("\n"));
}

export async function offerQuestsAfterTile(
  app: HTMLElement,
  getSave: () => Save,
  commit: (save: Save) => void,
  prompt: Prompt,
) {
  const save = getSave();
  if (save.chenxi.quests.active.length >= questTuning.maxActive) return;
  if (!availableQuests(save).length) return;
  await showQuestBoard(app, getSave, commit, prompt, { offer: true });
}
