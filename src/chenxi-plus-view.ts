import { chenxiMoney } from "./data/chenxi-story";
import { jobByName } from "./data/chenxi-jobs";
import {
  inheritStats,
  reachedJobs,
  type ChenxiReplayOptions,
} from "./game/chenxi-ngplus";
import { minigamePlusCopy } from "./game/chenxi-minigame-plus";
import { STAT_LABELS, type Stat } from "./game/opening";
import type { Save } from "./game/saves";
import { chenxiPlusTuning } from "./data/chenxi-plus-tuning";
import "./chenxi-tiles/city-minigame-plus.css";

const stats = Object.keys(STAT_LABELS) as Stat[];

export function minigamePlusMarkup(save: Save) {
  const copy = minigamePlusCopy(save);
  return `<p class="city-mg-streak" data-minigame-streak="${copy.streak}">${copy.streakText}</p>
    <label class="city-mg-stake">
      <input type="checkbox" name="stake" ${copy.canStake ? "" : "disabled"}>
      <span>${copy.stakeText}${copy.canStake ? "" : "（現金不足）"}</span>
    </label>`;
}

export function readMinigameStake(root: ParentNode) {
  return !!root.querySelector<HTMLInputElement>('input[name="stake"]')?.checked;
}

export async function configureNgPlus(
  app: HTMLElement,
  last: Save,
): Promise<ChenxiReplayOptions | null> {
  const jobs = reachedJobs(last);
  const start = last.chenxiStart ?? last;
  const inherited = inheritStats(start.stats, last.stats);
  const dialog = document.createElement("dialog");
  dialog.className = "hunter-result chenxi-ngplus";
  dialog.setAttribute("aria-label", "二週目");
  dialog.innerHTML = `<form method="dialog">
    <h2>二週目</h2>
    <p class="hunter-result-copy">繼承圖鑑與成就，並帶回上一局的部分四維。可選一個前世職業，該職業特長會在本局持續生效。</p>
    <p>繼承後四維：${stats.map((stat) => `${STAT_LABELS[stat]} ${inherited[stat]}`).join("・")}</p>
    <fieldset>
      <legend>前世職業</legend>
      ${
        jobs.length
          ? jobs
              .map(
                (name, index) =>
                  `<label><input type="radio" name="past-job" value="${name}" ${index === 0 ? "checked" : ""}> ${name}${jobByName(name).skill ? `・${jobByName(name).skill}` : ""}</label>`,
              )
              .join("")
          : "<p>上一局尚未轉職，本局沒有前世職業特長。</p>"
      }
    </fieldset>
    <label><input type="checkbox" name="job-lock" ${jobs.length ? "" : "disabled"}> 限定職業（只能走所選前世職業的路線）</label>
    <label><input type="checkbox" name="turn-limit"> 限定回合（${chenxiPlusTuning.ngPlus.limitedTurns} 回）</label>
    <p class="hunter-result-copy">完成挑戰可獲得圖鑑外觀：前世印記、限定職章、短途旅人。職業圖鑑過半再通關可獲得圖鑑旅人。</p>
    <div class="hunter-result-actions">
      <button type="submit" class="action" value="start" autofocus>開始二週目</button>
      <button type="submit" class="action" value="cancel">取消</button>
    </div>
  </form>`;
  dialog.oncancel = (event) => {
    event.preventDefault();
    dialog.close("cancel");
  };
  app.append(dialog);
  try {
    dialog.showModal();
    const value = await new Promise<string>((resolve) => {
      dialog.addEventListener("close", () => resolve(dialog.returnValue), {
        once: true,
      });
    });
    if (value !== "start") return null;
    const pastJob =
      dialog.querySelector<HTMLInputElement>('input[name="past-job"]:checked')
        ?.value ?? null;
    return {
      ngPlus: true,
      pastJob,
      jobLock: !!dialog.querySelector<HTMLInputElement>(
        'input[name="job-lock"]',
      )?.checked,
      turnLimit: !!dialog.querySelector<HTMLInputElement>(
        'input[name="turn-limit"]',
      )?.checked,
    };
  } finally {
    dialog.remove();
  }
}

export function ngPlusHudNote(save: Save) {
  const plus = save.chenxi.ngPlus;
  if (!plus) return "";
  const bits = [
    plus.pastJob ? `前世・${plus.pastJob}` : "二週目",
    plus.jobLock ? "限定職業" : "",
    plus.turnLimit ? `限定 ${plus.turnLimit} 回` : "",
  ].filter(Boolean);
  return bits.join("・");
}

export { chenxiMoney };
