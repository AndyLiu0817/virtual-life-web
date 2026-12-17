import { entranceSubjectPlan, subjectLabels } from "./data/majors";
import { playEffect } from "./audio";
import { cgPicture, portraitCg } from "./portrait-art";
import examResult from "../art/cg_exam_result_final.jpg";
import { sceneArt } from "./event-view";
import {
  type Attempt,
  allowsAssists,
  examPlans,
  questionsById,
  remainingAssists,
  useAssist,
} from "./game/questions";
import "./exam-view.css";

export function showAssessment(
  container: HTMLElement,
  attempt: Attempt,
  intellect: number,
  onProgress: (() => void) | undefined,
  onComplete: () => void,
) {
  const presentation = {
    quiz: ["小考", "classroom", "teacher"],
    juniorQuiz: ["小考", "classroom", "teacher"],
    universityEntrance: ["大學聯考", "exam", "proctor"],
    contestTrivia: ["智囊搶答", "auditorium", "host"],
  };
  const [title, scene, npc] = presentation[attempt.kind];
  container.innerHTML = `<section class="assessment" aria-label="${title}">
    <div class="assessment-art" data-tone="scene">${sceneArt(scene, npc)}</div>
    <div class="assessment-copy">
      <header><h1 id="assessment-title">${title}</h1><p class="assessment-subject" hidden></p><p class="assessment-meta"></p></header>
      <h2 class="assessment-question" tabindex="-1"></h2>
      <div class="assessment-options"></div>
      ${allowsAssists(attempt.kind) ? `<div class="assessment-help"><p role="status"></p><button class="action" type="button">刪去一個錯誤選項</button></div>` : ""}
      <p class="assessment-save" role="status" hidden></p>
    </div>
  </section>`;
  const meta = container.querySelector<HTMLElement>(".assessment-meta")!;
  const subject = container.querySelector<HTMLElement>(".assessment-subject")!;
  const heading = container.querySelector<HTMLElement>(".assessment-question")!;
  const options = container.querySelector<HTMLElement>(".assessment-options")!;
  const help = container.querySelector<HTMLButtonElement>(
    ".assessment-help button",
  );
  const assistStatus =
    container.querySelector<HTMLElement>(".assessment-help p");
  function render() {
    const index = attempt.items.findIndex(({ answer }) => answer === null);
    const item = attempt.items[index];
    const question = questionsById.get(item.id)!;
    if (question.subject) {
      const within = index % entranceSubjectPlan.length;
      const label = subjectLabels[question.subject];
      subject.textContent = label;
      subject.hidden = false;
      meta.textContent = `${label} 第 ${within + 1}／${entranceSubjectPlan.length} 題`;
    } else {
      meta.textContent = `第 ${index + 1} ／ ${attempt.items.length} 題・${question.category}`;
    }
    heading.textContent = question.prompt;
    options.replaceChildren(
      ...question.options.map(({ text }, optionIndex) => {
        const choice = document.createElement("button");
        choice.type = "button";
        choice.className = "assessment-option";
        choice.disabled = item.removed === optionIndex;
        choice.textContent = `${"ABCD"[optionIndex]}  ${choice.disabled ? "已排除" : text}`;
        choice.onclick = () => {
          playEffect(
            question.options[optionIndex].correct
              ? "answer_right"
              : "answer_wrong",
          );
          item.answer = optionIndex;
          if (index === attempt.items.length - 1) onComplete();
          else {
            render();
            heading.focus();
            onProgress?.();
          }
        };
        return choice;
      }),
    );
    if (help && assistStatus) {
      const remaining = remainingAssists(attempt, intellect);
      help.disabled = !remaining || item.removed !== null;
      assistStatus.textContent = `剩餘 ${remaining} 次${item.removed === null ? "" : "・本題已排除一個選項"}`;
    }
  }
  if (help)
    help.onclick = () => {
      useAssist(attempt, intellect);
      render();
      heading.focus();
      onProgress?.();
    };
  render();
  heading.focus();
}

export function resultScene(
  title: string,
  details: string,
  passed: boolean,
  failureScene = "gate_dusk",
) {
  return `<main class="stage assessment-result">
    ${passed ? cgPicture({ landscape: examResult, portrait: portraitCg("cg_exam_result") }, "event-background") : sceneArt(failureScene)}
    <section class="assessment-card"><h1 tabindex="-1">${title}</h1>${details}<p id="notice" role="status"></p></section>
  </main>`;
}

export const scoreText = (correct: number, subjectExam: boolean) =>
  `答對 ${correct}／${subjectExam ? examPlans.universityEntrance.length : 10} 題`;
