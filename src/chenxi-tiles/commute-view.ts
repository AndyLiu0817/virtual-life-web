import { jobArt, preloadJobArt } from "../chenxi-job-art";
import { commuteRewards, commuteRush as rules } from "../data/chenxi-story";
import {
  createRun,
  step,
  tierOf,
  type Move,
  type Tier,
} from "../game/chenxi-commute";
import type { Save } from "../game/saves";
import { commuteFinishMs, createCommuteScene } from "./commute-scene";
import { minigamePlusMarkup, readMinigameStake } from "../chenxi-plus-view";
import "./commute-view.css";
import "./city-minigame-plus.css";

type Result = { tier: Tier; score: number | null };
type PlusControls = {
  save: Save;
  begin: (stake: boolean) => void;
};

export async function playCommute(
  app: HTMLElement,
  settle: (result: Result) => string[],
  random = Math.random,
  gender: Save["gender"],
  job: string,
  plus?: PlusControls,
) {
  await preloadJobArt(job, gender, "pawn");
  const art = jobArt(job, gender, "pawn");
  const dialog = document.createElement("dialog");
  dialog.className = "chenxi-commute";
  dialog.setAttribute("aria-labelledby", "commute-title");
  dialog.oncancel = (event) => event.preventDefault();
  app.append(dialog);
  const scene = createCommuteScene(
    dialog,
    gender,
    art.fallback ? undefined : art.url,
  );
  let frame = 0;
  try {
    dialog.innerHTML = `
      <section class="commute-panel">
        <h2 id="commute-title">打卡衝刺</h2>
        <p>上班快遲到了！在 ${rules.durationMs / 1000} 秒內左右閃開路人和機車。</p>
        <p>點畫面左右半邊、按 ◀ ▶，或用方向鍵與 <span style="white-space: nowrap">A／D</span> 換道。</p>
        <p>成功閃過障礙 ＋1 分，撞到 −${rules.hitPenalty} 分。S 級需要 ${rules.tiers.S} 分。</p>
        ${plus ? minigamePlusMarkup(plus.save) : ""}
        <button type="button" value="start">開始</button>
        <button type="button" value="skip">跳過（直接拿 B 級獎勵）</button>
      </section>`;
    const decision = new Promise<string>((resolve) => {
      dialog.querySelectorAll<HTMLButtonElement>("button").forEach((button) => {
        button.onclick = () => resolve(button.value);
      });
    });
    dialog.showModal();
    const choice = await decision;
    plus?.begin(readMinigameStake(dialog));
    let result: Result = { tier: commuteRewards.skip, score: null };
    if (choice === "start") {
      dialog.innerHTML = `
        <div class="commute-play">
          <header><h2 id="commute-title">打卡衝刺</h2><span class="commute-meter"></span></header>
          <div class="commute-road" aria-label="三線道"></div>
          <footer><button type="button" aria-label="向左">◀</button><button type="button" aria-label="向右">▶</button></footer>
        </div>`;
      const road = dialog.querySelector<HTMLElement>(".commute-road")!;
      const meter = dialog.querySelector<HTMLElement>(".commute-meter")!;
      const [left, right] =
        dialog.querySelectorAll<HTMLButtonElement>("footer button");
      road.style.setProperty("--lane-width", `${100 / rules.lanes}%`);
      const presentation = scene.attach(road);
      let run = createRun(Math.floor(random() * 2 ** 32));
      function input(direction: Move) {
        run = step(run, 0, direction);
        render();
      }
      left.onclick = () => input(-1);
      right.onclick = () => input(1);
      dialog.onclick = (event) => {
        if ((event.target as HTMLElement).closest("button")) return;
        const { left, width } = dialog.getBoundingClientRect();
        input(event.clientX < left + width / 2 ? -1 : 1);
      };
      dialog.onkeydown = (event) => {
        const key = event.key.toLowerCase();
        const move =
          key === "arrowleft" || key === "a"
            ? -1
            : key === "arrowright" || key === "d"
              ? 1
              : 0;
        if (move) {
          event.preventDefault();
          if (!event.repeat) input(move);
        }
      };
      function render() {
        meter.textContent = `${Math.ceil((rules.durationMs - run.elapsed) / 1000)} 秒 ・ ${run.score} 分`;
        presentation.render(run);
      }
      render();
      left.focus();
      result = await new Promise<Result>((resolve) => {
        let previous = performance.now();
        const animate = (now: number) => {
          run = step(run, Math.max(0, now - previous));
          previous = now;
          render();
          if (run.elapsed >= rules.durationMs)
            resolve({ tier: tierOf(run.score), score: run.score });
          else frame = requestAnimationFrame(animate);
        };
        frame = requestAnimationFrame(animate);
      });
      left.onclick = right.onclick = null;
      await new Promise<void>((resolve) => {
        const started = performance.now();
        const finish = () => {
          cancelAnimationFrame(frame);
          dialog.onclick = null;
          document.removeEventListener("keydown", skip, true);
          resolve();
        };
        const skip = (event: KeyboardEvent) => {
          event.preventDefault();
          event.stopPropagation();
          finish();
        };
        dialog.onkeydown = null;
        dialog.onclick = finish;
        document.addEventListener("keydown", skip, true);
        const animate = (now: number) => {
          const elapsed = now - started;
          presentation.finish(run, elapsed);
          if (elapsed >= commuteFinishMs) finish();
          else frame = requestAnimationFrame(animate);
        };
        presentation.finish(run, 0);
        frame = requestAnimationFrame(animate);
      });
    }
    dialog.onkeydown = null;
    dialog.onclick = null;
    const rewards = settle(result);
    dialog.innerHTML = `
      <section class="commute-panel">
        <h2 id="commute-title">打卡衝刺・結算</h2>
        <p class="commute-tier">${result.tier} 級</p>
        <p>${result.score === null ? "已跳過" : `${result.score} 分`}</p>
        <ul>${rewards.map((reward) => `<li>${reward}</li>`).join("")}</ul>
        <button type="button">確定</button>
      </section>`;
    const confirm = dialog.querySelector<HTMLButtonElement>("button")!;
    await new Promise<void>((resolve) => {
      confirm.onclick = () => resolve();
      confirm.focus();
    });
  } finally {
    cancelAnimationFrame(frame);
    scene.dispose();
    dialog.close();
    dialog.remove();
  }
}
