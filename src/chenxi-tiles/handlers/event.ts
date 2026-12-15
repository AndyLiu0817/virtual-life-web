import { insureCashEvent } from "../map-card-turn";
import { chenxiEvent } from "../../data/chenxi-economy";
import { openAudioDialog, playEffect } from "../../audio";
import { changeText, eventPresentation } from "../../event-view";
import { drawChenxiEvent } from "../../game/chenxi-events";
import { drawStockNews } from "../../game/chenxi-stocks";
import { money } from "../dialog";
import type { ChenxiTileHandler } from "../registry";

export default {
  kind: "event",
  async play({ app, getSave, commit, prompt }) {
    const news = drawStockNews(getSave());
    if (news) {
      commit(news.save);
      playEffect(news.good ? "event_good" : "event_bad");
      const change = `${news.good ? "＋" : "−"}${Math.abs(news.pct) * 100}%`;
      await prompt(
        `股市快訊・${news.name}`,
        `${news.text}\n股價 ${money(news.before)} → ${money(news.after)}（${change}）`,
      );
      return;
    }
    const before = getSave();
    let { save, outcome, jobBonus, cashLoss } = drawChenxiEvent(before);
    if (cashLoss && outcome.kind === "bad") {
      save = (await insureCashEvent(prompt, before, save, cashLoss)).save;
      outcome = {
        ...outcome,
        change: { target: "cash", amount: save.cash - before.cash },
      };
    }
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
