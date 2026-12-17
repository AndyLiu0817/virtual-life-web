import { jobArt } from "./chenxi-job-art";
import { openAudioDialog, playEffect } from "./audio";
import { cgPicture, portraitCg, type CgPair } from "./portrait-art";
import confessionBg from "../art/cg_confession_bg_final.jpg";
import { currentPartner } from "./data/love-partners";
import { sceneArt } from "./event-view";
import {
  breakUp,
  canDate,
  confess,
  drawDate,
  loveChoices,
  isRomanceStage,
  meetPartner,
  settleDate,
} from "./game/love";
import type { Save } from "./game/saves";
import { loveCutout, portraitUrl, type Expression } from "./love-art";
import "./love-view.css";
import { chenxiLove, chenxiStory } from "./data/chenxi-story";
import {
  familyBranches,
  familyIntro,
  wedding,
} from "./data/chenxi-story-script";
import {
  canPropose,
  chooseFamily,
  drawFamilySupport,
  marry,
  settleFamilyEvent,
  shouldAskFamily,
} from "./game/chenxi-love";
import { fillScript, scriptVars } from "./game/chenxi-story";
import { playScript } from "./chenxi-tiles/script-player";
import type { ChenxiTileContext } from "./chenxi-tiles/registry";

const weddingArt = import.meta.glob<string>("../art/cg_wedding_*_final.jpg", {
  eager: true,
  import: "default",
  query: "?url",
});

const weddingPortraits = import.meta.glob<string>(
  "../art/cg_wedding_*_portrait.jpg",
  {
    eager: true,
    import: "default",
    query: "?url&no-inline",
  },
);

export const weddingCg = (partnerId: string): CgPair => ({
  landscape: weddingArt[`../art/cg_wedding_${partnerId}_final.jpg`],
  portrait: weddingPortraits[`../art/cg_wedding_${partnerId}_portrait.jpg`],
});

const locations = ["cafe", "riverside", "festival", "library"];
function button(label: string, value = "continue") {
  return `<button type="button" value="${value}">${label}</button>`;
}

type Screen = {
  title: string;
  label: string;
  text?: string;
  result?: string;
  art?: string;
  actions: string;
};

export async function playLoveTile(
  dialog: HTMLDialogElement,
  initial: Save,
  city?: Pick<ChenxiTileContext, "app" | "commit" | "prompt" | "money">,
  random = Math.random,
): Promise<Save> {
  if (!isRomanceStage(initial)) return initial;
  const inCity = initial.stage === "chenxi";
  const tileLabel = inCity ? "晨曦市・約會格" : "大學・愛情格";
  const scene = locations[initial.completedDates % locations.length];
  const partner = currentPartner(initial.spouse ?? initial.partner);

  function screen({ title, label, text, result, art, actions }: Screen) {
    dialog.innerHTML = `<div class="love-card ${art ? "love-scene" : ""}">
      ${art ? `<div class="love-art">${art}</div>` : ""}
      <section class="love-copy">
        <p class="love-label">${label}</p>
        <h2 id="love-title" tabindex="-1">${title}</h2>
        ${text ? `<p class="love-dialogue">${text}</p>` : ""}
        ${result ? `<p class="love-result">${result}</p>` : ""}
        <div class="love-actions">${actions}</div>
      </section>
    </div>`;
    if (!dialog.open) openAudioDialog(dialog, "dialog_open", "story");
    dialog
      .querySelector<HTMLElement>("#love-title")!
      .focus({ preventScroll: true });
    dialog.scrollTop = 0;
    return new Promise<string>((resolve) => {
      dialog.onclick = (event) => {
        const choice = (event.target as HTMLElement).closest("button");
        if (!choice || choice.disabled) return;
        dialog.onclick = null;
        resolve(choice.value);
      };
    });
  }

  function dateArt(expression: Expression, location = scene) {
    return `${sceneArt(location)}<img class="love-expression" src="${portraitUrl(partner!.id, expression)}" alt="">`;
  }

  dialog.oncancel = (event) => event.preventDefault();
  try {
    if (inCity && city && partner) {
      const vars = scriptVars(initial);
      if (shouldAskFamily(initial)) {
        await playScript(city.app, { ...familyIntro, scene }, vars);
        const answer = await city.prompt(
          "要告訴戀人父親的事嗎？",
          "",
          [fillScript("告訴 {戀人}", vars), "先不說"],
          "block",
        );
        const choice = answer === 0 ? "told" : "silent";
        await playScript(city.app, { ...familyBranches[choice], scene }, vars);
        initial = chooseFamily(initial, choice);
        city.commit(initial);
      }
      if (initial.spouse) {
        const support = drawFamilySupport(initial, random);
        const location = chenxiStory.scenes.family;
        if (support)
          await playScript(
            city.app,
            { id: "family-support", scene: location, lines: [support] },
            vars,
          );
        const outcome = settleFamilyEvent(initial, random);
        city.commit(outcome.save);
        await screen({
          title: outcome.event.title,
          label: "家庭事件",
          text: fillScript(outcome.event.text, vars),
          result:
            outcome.change.target === "cash"
              ? `現金 ＋${city.money(outcome.change.amount)}`
              : `魅力 ＋${outcome.change.amount}`,
          art: dateArt("happy", location),
          actions: button("確定"),
        });
        return outcome.save;
      }
    }
    if (!partner) {
      const choice = await screen({
        title: "想認識誰？",
        label: tileLabel,
        text: `魅力 ${initial.stats.charm} ・ 現金 ${initial.cash.toLocaleString("zh-TW")} 元`,
        actions: `<div class="love-candidates">${loveChoices(initial)
          .map(
            (candidate) => `
            <button type="button" value="${candidate.id}" class="love-candidate" ${candidate.locked || !candidate.affordable ? "disabled" : ""}>
              <span class="love-candidate-art">
                <img src="${portraitUrl(candidate.id)}" alt="">
              </span>
              <span class="love-candidate-info">
                <strong>${candidate.name}</strong><span>${candidate.tier} ・ 魅力 ${candidate.charm}</span>
                <small>${candidate.fee.toLocaleString("zh-TW")} 元${candidate.locked ? " ・ 魅力不足" : candidate.affordable ? "" : " ・ 現金不足"}</small>
              </span>
            </button>
          `,
          )
          .join("")}</div>${button("先不要", "skip")}`,
      });
      const updated = meetPartner(initial, choice);
      const met = currentPartner(updated.partner);
      if (!met || updated === initial) return initial;
      await screen({
        title: met.name,
        label: "初次見面",
        text: met.lines.intro,
        result: `認識費 −${met.fee.toLocaleString("zh-TW")} 元`,
        art: `${sceneArt(scene)}<img class="love-expression" src="${portraitUrl(met.id)}" alt="">`,
        actions: button("確定"),
      });
      return updated;
    }

    const choice = await screen({
      title: partner.name,
      label: initial.dating ? "交往中" : "已認識",
      result: `愛情度 ${initial.affection} ／ ${initial.dating ? 99 : 60}`,
      art: dateArt("neutral"),
      actions:
        button("約會", "date") +
        (city && canPropose(initial)
          ? `<button type="button" value="propose" ${initial.cash < chenxiLove.weddingFee ? "disabled" : ""}>求婚 ${city.money(chenxiLove.weddingFee)}${initial.cash < chenxiLove.weddingFee ? " ・ 現金不足" : ""}</button>`
          : "") +
        button("分手", "breakup") +
        button("先不要", "skip"),
    });
    if (choice === "skip") return initial;
    if (choice === "propose" && city) {
      const confirm = await screen({
        title: `要向${partner.name}求婚嗎？`,
        label: "求婚",
        text: `婚禮費用 ${city.money(chenxiLove.weddingFee)}`,
        art: dateArt("shy"),
        actions: button("取消", "skip") + button("確認求婚", "propose"),
      });
      if (confirm !== "propose") return initial;
      const married = marry(initial);
      if (married === initial) return initial;
      dialog.close();
      const cg = weddingCg(partner.id);
      await playScript(city.app, wedding, {
        ...scriptVars(initial),
        background: cg.landscape,
        backgroundPortrait: cg.portrait,
      });
      city.commit(married);
      await screen({
        title: "結婚結算",
        label: partner.name,
        result: `配偶薪水每回合 ＋${city.money(partner.salary)} ・ 經過起點四維各 ＋${chenxiLove.spouseStat} ・ 約會格改成家庭事件`,
        art: dateArt("happy"),
        actions: button("確定"),
      });
      return married;
    }
    if (choice === "breakup") {
      const confirm = await screen({
        title: `要和${partner.name}分手嗎？`,
        label: "分手",
        text: "分手後愛情度會歸零。",
        art: dateArt("sad"),
        actions: button("取消", "skip") + button("確認分手", "breakup"),
      });
      return confirm === "breakup" ? breakUp(initial) : initial;
    }

    // A saved score of 60 can also resume a confession from an imported game.
    if (initial.dating || initial.affection !== 60) {
      if (!canDate(initial)) {
        playEffect("event_bad");
        await screen({
          title: partner.name,
          label: "改天再約",
          text: partner.lines.decline,
          result: `愛情度 ${initial.affection} ・ 魅力門檻 ${partner.charm}`,
          art: dateArt("sad"),
          actions: button("確定"),
        });
        return initial;
      }

      await screen({
        title: `和${partner.name}約會`,
        label: inCity ? "都會約會" : "校園約會",
        text: partner.lines.date,
        art: dateArt("neutral"),
        actions: button("開始聊天"),
      });

      const questions = drawDate(initial, random);
      let correct = 0;
      for (const [index, question] of questions.entries()) {
        const order = [0, 1, 2];
        for (let last = order.length - 1; last > 0; last--) {
          const other = Math.floor(random() * (last + 1));
          [order[last], order[other]] = [order[other], order[last]];
        }
        const answer = await screen({
          title: question.text,
          label: `第 ${index + 1} 題 ／ 3 ・ ${question.topic}`,
          art: dateArt("neutral"),
          actions: order
            .map((option) => button(question.choices[option], String(option)))
            .join(""),
        });
        const right = answer === "0";
        correct += Number(right);
        playEffect(right ? "answer_right" : "answer_wrong");
        await screen({
          title: right ? "答對了！" : "答錯了",
          label: partner.name,
          text: right ? partner.lines.right : partner.lines.wrong,
          result: right ? undefined : `正確答案是「${question.choices[0]}」。`,
          art: dateArt(right ? "happy" : "annoyed"),
          actions: button(index < 2 ? "下一題" : "查看結果"),
        });
      }
      const { save, gained } = settleDate(
        initial,
        correct,
        questions.map(({ id }) => id),
      );
      initial = save;
      if (gained) playEffect("gain");
      await screen({
        title: "約會結算",
        label: partner.name,
        text: `答對 ${correct} ／ 3 題`,
        result: `愛情度 ＋${gained} ・ 目前 ${initial.affection} ／ ${initial.dating ? 99 : 60}`,
        art: dateArt(correct >= 2 ? "happy" : "shy"),
        actions: button(
          !initial.dating && initial.affection === 60 ? "告白" : "確定",
        ),
      });
    }

    const outcome = confess(initial);
    if (!outcome) return initial;
    playEffect(outcome.success ? "event_good" : "loss");
    const career = inCity
      ? jobArt(initial.chenxi.job, initial.gender, "portrait")
      : undefined;
    const player =
      career && !career.fallback
        ? career.url
        : loveCutout(`hero-${initial.gender}`);
    await screen({
      title: outcome.success ? "告白成功" : "告白失敗",
      label: `向${partner.name}告白`,
      text: outcome.success ? partner.lines.success : partner.lines.failure,
      result: outcome.success
        ? "正式交往 ・ 愛情度 60 ／ 99"
        : "愛情度 −10 ・ 目前 50 ／ 60",
      art: `${cgPicture({ landscape: confessionBg, portrait: portraitCg("cg_confession_bg") }, "love-confession-bg")}
        <div class="love-couple">
          <img src="${player}" alt="主角"${career?.fallback === false ? ' class="love-career-portrait"' : ""}>
          <img class="love-partner-cutout" src="${loveCutout(partner.id)}" alt="${partner.name}">
        </div>`,
      actions: button("確定"),
    });
    return outcome.save;
  } finally {
    dialog.onclick = null;
    dialog.oncancel = null;
    dialog.close();
  }
}
