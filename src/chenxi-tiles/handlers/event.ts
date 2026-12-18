import { insureCashEvent } from "../map-card-turn";
import { chenxiEvent } from "../../data/chenxi-economy";
import { openAudioDialog } from "../../audio";
import { showPartyGrowth } from "../../beast-evolution";
import { changeText, eventPresentation, sceneArt } from "../../event-view";
import { applyEventJobBonus } from "../../game/chenxi-events";
import {
  drawLifeEvent,
  lifeCashText,
  type LifeEventResult,
} from "../../game/chenxi-life-events";
import { drawEventDeity } from "../../game/events";
import type { ValueChange } from "../../game/deities";
import type { ChenxiTileHandler } from "../registry";

type Presentation = Awaited<ReturnType<typeof eventPresentation>>;
type EventSound = "event_good" | "event_bad" | "deity" | "dialog_open";

async function showEvent(
  app: HTMLElement,
  presentation: Presentation,
  lines: (string | DocumentFragment)[],
  sound: EventSound,
) {
  const dialog = app.querySelector<HTMLDialogElement>(
    ".event-dialog:not(.activity-dialog)",
  )!;
  const stage = dialog.querySelector<HTMLElement>(".event-stage")!;
  stage.dataset.tone = presentation.tone;
  stage.innerHTML = presentation.art;
  dialog.querySelector(".event-label")!.textContent = presentation.label;
  dialog.querySelector("#event-title")!.textContent = presentation.title;
  dialog.querySelector("#event-text")!.textContent = presentation.text;
  const result = dialog.querySelector("#event-result")!;
  result.textContent = presentation.result;
  for (const content of lines) {
    const line = document.createElement("span");
    line.append(content);
    if (result.childNodes.length) result.append(document.createElement("br"));
    result.append(line);
  }
  await new Promise<void>((resolve) => {
    dialog.addEventListener("close", () => resolve(), { once: true });
    openAudioDialog(dialog, sound);
  });
  stage.replaceChildren();
}

function bonusLines(jobBonus?: ValueChange) {
  return jobBonus
    ? [`職業加成：${changeText(jobBonus).replace("＋", "+")}`]
    : [];
}

export async function showLifeEvent(
  app: HTMLElement,
  result: LifeEventResult,
  shadow = false,
  jobBonus?: ValueChange,
) {
  const { event, effects } = result;
  const prefix = shadow ? "影踩到了人生無常。" : "";
  const art = sceneArt(event.scene, event.npc);
  const text = result.protected
    ? "護心獅打了個哈欠，順手把今天的小倒楣吹走了。"
    : result.nothing
      ? "幸好什麼事也沒發生。"
      : event.text;
  const sides = { player: "你", shadow: "影", city: "全市" };
  const lines: (string | DocumentFragment)[] = Object.entries(sides).flatMap(
    ([side, name]) => {
      const changes = effects.filter((effect) => effect.side === side);
      if (!changes.length) return [];
      const line = document.createDocumentFragment();
      line.append(`${name}：`);
      for (const [index, { stockLabel, text }] of changes.entries()) {
        if (index) line.append("、");
        if (stockLabel) {
          const label = document.createElement("span");
          label.className = "event-stock-label";
          label.textContent = stockLabel;
          line.append(label, " ");
        }
        line.append(text);
      }
      return [line];
    },
  );
  if (!shadow)
    lines.push(`人生經驗 ＋${chenxiEvent.experience}`, ...bonusLines(jobBonus));
  await showEvent(
    app,
    {
      tone: "scene",
      art,
      label: "人生無常",
      title: result.protected ? "護心獅・無事發生" : event.title,
      text: prefix + text,
      result: "",
    },
    lines,
    result.cashLoss ? "event_bad" : "dialog_open",
  );
}

export default {
  kind: "event",
  async play({ app, getSave, commit, prompt }) {
    const before = getSave();
    const random = Math.random;
    const initial = {
      ...before,
      experience: before.experience + chenxiEvent.experience,
    };
    if (random() < chenxiEvent.deityChance) {
      const { save, outcome, jobBonus } = applyEventJobBonus(
        drawEventDeity(initial, random),
      );
      commit(save);
      await showEvent(
        app,
        await eventPresentation(outcome, save.gender, chenxiEvent.experience),
        bonusLines(jobBonus),
        outcome.kind === "deity" ? "deity" : "dialog_open",
      );
      return;
    }
    const draw = drawLifeEvent(initial, "player", random);
    if (draw.cashLoss) {
      draw.save = (
        await insureCashEvent(prompt, before, draw.save, draw.cashLoss)
      ).save;
      draw.effects = draw.effects.map((effect) =>
        effect.side === "player"
          ? { ...effect, text: lifeCashText(draw.save.cash - before.cash) }
          : effect,
      );
    }
    const result = applyEventJobBonus(draw);
    commit(result.save);
    await showLifeEvent(app, result, false, result.jobBonus);
    await showPartyGrowth(app, result.save, result.growth, "event");
  },
} satisfies ChenxiTileHandler;
