import { updateCollection } from "../../collection-view";
import { promptForEventChoice } from "../../choice-event-view";
import { insureCashEvent } from "../map-card-turn";
import { chenxiEvent } from "../../data/chenxi-economy";
import { openAudioDialog } from "../../audio";
import { showPartyGrowth } from "../../beast-evolution";
import { changeText, eventPresentation, sceneArt } from "../../event-view";
import { applyEventJobBonus } from "../../game/chenxi-events";
import { careerTuning } from "../../data/career-tuning";
import { drawFortune } from "../../game/chenxi-fortune";
import { drawJobEvent, resolveJobEvent } from "../../game/chenxi-job-events";
import {
  applyLifeEvent,
  drawLifeEvent,
  lifeCashText,
  type LifeEventResult,
} from "../../game/chenxi-life-events";
import { drawEventDeity, resolveChoiceEvent } from "../../game/events";
import type { ValueChange } from "../../game/deities";
import type { ChenxiTileHandler } from "../registry";
import { jobArt } from "../../chenxi-job-art";
import type { Save } from "../../game/saves";

type Presentation = Awaited<ReturnType<typeof eventPresentation>>;
type EventSound = "event_good" | "event_bad" | "deity" | "dialog_open";

function storyArt(save: Save, scene: string, npc: string) {
  return `${sceneArt(scene, npc)}<img class="event-hero" src="${jobArt(save.chenxi.job, save.gender, "stand").url}" alt="">`;
}

async function showEvent(
  app: HTMLElement,
  presentation: Presentation,
  lines: (string | DocumentFragment)[],
  sound: EventSound,
  cast = false,
) {
  const dialog = app.querySelector<HTMLDialogElement>(
    ".event-dialog:not(.activity-dialog)",
  )!;
  const stage = dialog.querySelector<HTMLElement>(".event-stage")!;
  stage.dataset.tone = presentation.tone;
  if (cast) stage.dataset.cast = "story";
  else delete stage.dataset.cast;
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
  delete stage.dataset.cast;
}

function saveHint(save: { zodiac: string; bloodType: string }) {
  return `${save.zodiac}座・${save.bloodType} 型影響籤運`;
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
  const text =
    result.choiceText ??
    (result.protected
      ? "護心獅打了個哈欠，順手把今天的小倒楣吹走了。"
      : result.nothing
        ? "幸好什麼事也沒發生。"
        : event.text);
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
    const roll = random();
    if (roll < chenxiEvent.deityChance) {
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
    if (roll < chenxiEvent.deityChance + careerTuning.fortuneChance) {
      const fortune = drawFortune(initial, random);
      commit(fortune.save);
      await showEvent(
        app,
        {
          tone: "scene",
          art: storyArt(before, fortune.story.scene, fortune.story.npc),
          label: "命運抽籤",
          title: fortune.story.title,
          text: `${fortune.story.text}（${saveHint(before)}）`,
          result: "",
        },
        [changeText(fortune.change)],
        fortune.good ? "event_good" : "event_bad",
        true,
      );
      return;
    }
    if (
      roll <
      chenxiEvent.deityChance +
        careerTuning.fortuneChance +
        careerTuning.jobEventChance
    ) {
      const event = drawJobEvent(before, random);
      if (event) {
        const index = await promptForEventChoice(
          app.querySelector<HTMLDialogElement>(".activity-dialog")!,
          before,
          event.choices.map((choice) => ({
            name: choice.name,
            result: {
              text: choice.text,
              changes: {
                ...(choice.cash ? { cash: choice.cash } : {}),
                ...choice.stats,
              },
            },
          })) as unknown as import("../../data/choice-events").EventChoices,
          {
            tone: "scene",
            art: storyArt(before, event.scene, event.npc),
            title: event.title,
            text: event.text,
          },
        );
        const selected = resolveJobEvent(before, event, index);
        if (!selected) return;
        const save = {
          ...selected.save,
          experience: initial.experience,
        };
        commit(save);
        await showEvent(
          app,
          {
            tone: "scene",
            art: storyArt(save, event.scene, event.npc),
            label: `${before.chenxi.job}・職業事件`,
            title: event.title,
            text: selected.text,
            result: "",
          },
          selected.changes.map((change) => changeText(change)),
          "dialog_open",
          true,
        );
        return;
      }
    }
    let draw = drawLifeEvent(before, "player", random, true);
    let choiceCashEffect = -1;
    if (draw.choice) {
      const { event, choice } = draw;
      const index = await promptForEventChoice(
        app.querySelector<HTMLDialogElement>(".activity-dialog")!,
        before,
        choice,
        {
          tone: "scene",
          art: sceneArt(event.scene, event.npc),
          title: event.title,
          text: event.text,
        },
      );
      const selected = resolveChoiceEvent(before, choice, index);
      if (!selected) return;
      updateCollection([], { choiceEvents: 1 });
      if ("original" in selected) {
        draw = applyLifeEvent(before, event, "player", random) ?? {
          ...draw,
          nothing: true,
        };
      } else {
        choiceCashEffect = selected.changes.findIndex(
          ({ target }) => target === "cash",
        );
        const effects = selected.changes.map((change) => ({
          side: "player" as const,
          text: changeText(change),
        }));
        if (selected.doubleSalary)
          effects.push({ side: "player", text: "下次薪水加倍" });
        draw = {
          save: selected.save,
          event,
          effects,
          growth: [],
          choiceText: selected.text,
          cashLoss: selected.cashLoss,
        };
      }
    }
    draw.save = { ...draw.save, experience: initial.experience };
    if (draw.cashLoss) {
      draw.save = (
        await insureCashEvent(prompt, before, draw.save, draw.cashLoss)
      ).save;
      draw.effects = draw.effects.map((effect, index) =>
        draw.choiceText
          ? index === choiceCashEffect
            ? {
                ...effect,
                text: changeText({
                  target: "cash",
                  amount: draw.save.cash - before.cash,
                }),
              }
            : effect
          : effect.side === "player"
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
