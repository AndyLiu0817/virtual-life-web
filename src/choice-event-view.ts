import { activityPrompt } from "./activity-view";
import type {
  ChoiceResult,
  EventChoice,
  EventChoices,
} from "./data/choice-events";
import { changeText, type StoryPresentation } from "./event-view";
import { choiceAvailability } from "./game/events";
import type { ValueChange } from "./game/deities";
import { STAT_LABELS } from "./game/opening";
import type { Save } from "./game/saves";

function effectsText(result: ChoiceResult) {
  const effects = Object.entries(result.changes).map(([target, amount]) =>
    changeText({ target: target as ValueChange["target"], amount }),
  );
  if (result.doubleSalary) effects.push("下次薪水加倍");
  return effects.join(" ・ ");
}

function preview(choice: EventChoice) {
  if ("original" in choice) return "原本的結果";
  if ("condition" in choice) {
    const { stat, threshold, success, failure } = choice.condition;
    return `${STAT_LABELS[stat]} ${threshold} 以上：${effectsText(success)}；未達：${effectsText(failure)}`;
  }
  return [effectsText(choice.result), choice.detail]
    .filter(Boolean)
    .join(" ・ ");
}

export function promptForEventChoice(
  dialog: HTMLDialogElement,
  save: Save,
  pending: EventChoices,
  presentation: StoryPresentation,
) {
  return activityPrompt(dialog, {
    ...presentation,
    speaker: "選擇事件",
    choiceLayout: "club-event",
    choices: pending.map((choice) => {
      const unavailable = choiceAvailability(save, choice);
      return {
        name: choice.name,
        detail: preview(choice) + (unavailable ? `・${unavailable}` : ""),
        disabled: !!unavailable,
      };
    }),
  });
}
