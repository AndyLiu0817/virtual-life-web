import { openAudioDialog, playEffect } from "./audio";
import { bossTuning } from "./data/boss-tuning";
import { scoreRating } from "./game/campaign";
import type { ChenxiRating } from "./game/boss-schema";
import "./boss-result.css";

export const ordinaryChoices = ["從這張地圖開頭重來", "接受平凡人生"] as const;
export const replayChenxiCopy =
  "要重玩晨曦市嗎？四維、錢、卡片、戀愛都會回到剛進晨曦市；評價會保留較高的那次。";

async function resultDialog(
  app: HTMLElement,
  heading: string,
  content: string,
  options: readonly string[],
  music?: Parameters<typeof openAudioDialog>[2],
  allowCancel = false,
) {
  const dialog = document.createElement("dialog");
  dialog.className = "hunter-result";
  dialog.setAttribute("aria-label", heading);
  dialog.innerHTML = `<form method="dialog"><h2>${heading}</h2>${content}
    <div class="hunter-result-actions">${options.map((option, index) => `<button type="submit" class="action" value="${index}" ${index === 0 ? "autofocus" : ""}>${option}</button>`).join("")}</div>
  </form>`;
  dialog.oncancel = (event) => {
    event.preventDefault();
    if (allowCancel) dialog.close("1");
  };
  app.append(dialog);
  try {
    return await new Promise<number>((resolve) => {
      dialog.addEventListener(
        "close",
        () => resolve(Number(dialog.returnValue)),
        { once: true },
      );
      openAudioDialog(dialog, "dialog_open", music);
    });
  } finally {
    dialog.remove();
  }
}

export const confirmReplayChenxi = (app: HTMLElement) =>
  resultDialog(
    app,
    "重玩晨曦市",
    `<p class="hunter-result-copy">${`${replayChenxiCopy}也可選二週目，繼承部分四維與一個前世職業特長，並可加上限定職業或限定回合。`.replace(/([，。、；：！？])/g, "$1<wbr>")}</p>`,
    ["確認", "二週目", "取消"],
    undefined,
    true,
  );

export async function showBossRating(app: HTMLElement, rating: ChenxiRating) {
  const metrics = [
    ["用了幾回合", "turn", " 回"],
    ["總資產", "assets", " 元"],
    ["職業職級", "jobLevel", " 級"],
    ["收服靈獸", "caught", " 隻"],
    ["平常戰勝場", "wins", " 場"],
  ] as const;
  const scores = scoreRating(rating);
  playEffect(bossTuning.audio.grade);
  await resultDialog(
    app,
    "晨曦市結算",
    `
    <p class="hunter-grade" data-grade="${rating.grade}"><strong>${rating.grade}</strong> <span>${rating.score}／20 分</span></p>
    <table aria-label="評價項目"><thead><tr><th scope="col">項目</th><th scope="col">結果</th><th scope="col">得分</th></tr></thead><tbody>
    ${metrics.map(([label, key, unit]) => `<tr><th scope="row">${label}</th><td>${rating[key].toLocaleString("zh-TW")}${unit}</td><td>${scores[key]}／4</td></tr>`).join("")}
    </tbody></table><p class="hunter-result-copy">評價會影響結局。<wbr>想拿更高評價可以重玩晨曦市。</p>`,
    ["回標題"],
    bossTuning.audio.clear,
  );
}

export const showOrdinaryEnding = (app: HTMLElement) =>
  resultDialog(
    app,
    "平凡人生",
    "",
    ["回標題", ordinaryChoices[0]],
    bossTuning.audio.fail,
  );
