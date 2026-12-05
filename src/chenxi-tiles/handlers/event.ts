import { chenxiEvent } from "../../data/chenxi-economy";
import { openAudioDialog } from "../../audio";
import { changeText, eventPresentation } from "../../event-view";
import { drawChenxiEvent } from "../../game/chenxi-events";
import type { ChenxiTileHandler } from "../registry";

export default {
  kind: "event",
  async play({ app, getSave, commit }) {
    const { save, outcome, jobBonus } = drawChenxiEvent(getSave());
    commit(save);
    const presentation = await eventPresentation(
      outcome,
      save.gender,
      chenxiEvent.experience,
    );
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
    if (jobBonus) {
      const line = document.createElement("span");
      line.textContent = `職業加成：${changeText(jobBonus).replace("＋", "+")}`;
      result.append(document.createElement("br"), line);
    }
    await new Promise<void>((resolve) => {
      dialog.addEventListener("close", () => resolve(), { once: true });
      openAudioDialog(
        dialog,
        outcome.kind === "good"
          ? "event_good"
          : outcome.kind === "bad"
            ? "event_bad"
            : outcome.kind === "deity"
              ? "deity"
              : "dialog_open",
      );
    });
    stage.replaceChildren();
  },
} satisfies ChenxiTileHandler;
