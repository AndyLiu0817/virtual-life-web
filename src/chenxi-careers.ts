import { openAudioDialog } from "./audio";
import { jobArt } from "./chenxi-job-art";
import { jobByName, type ChenxiJob } from "./data/chenxi-jobs";
import { majors } from "./data/majors";
import { careerPaths, type Career } from "./game/career-paths";
import { jobSalary } from "./game/chenxi";
import { majorMatchesJob } from "./game/majors";
import { STAT_LABELS, type Stat } from "./game/opening";
import type { Save } from "./game/saves";
import "./chenxi-careers.css";

const tiers = ["起始", "第一層", "第二層", "第三層", "靈能", "最終職業"];
const mark = (ok: boolean) => (ok ? "✅" : "❌");
const number = (n: number) => n.toLocaleString("zh-TW");
const benefits = (job: ChenxiJob) =>
  `Lv.1 月薪 ${number(jobSalary(job, 1))} 元<br>攻擊 ${job.attack}　防禦 ${job.defense}${job.skill ? `<br>${job.skill}` : ""}`;

function summary(save: Save) {
  const { job, jobLevel } = save.chenxi;
  const current = jobByName(job);
  const education =
    save.ending === "universityExamFail"
      ? "聯考未錄取"
      : save.ending === "universityGraduate"
        ? "大學畢業"
        : "無聯考限制";
  return `<div class="career-summary">
 <img width="60" height="60" alt="" src="${jobArt(job, save.gender, "portrait").url}">
 <div><strong>${job} Lv.${jobLevel}</strong> ・ ${tiers[current.tier]}<br>${current.titles[jobLevel - 1]} ・ ${education}
 ${save.major ? `・${majors[save.major].name}（${majorMatchesJob(save.major, job) ? "績效門檻降低" : "現職無加成"}）` : ""}</div>
 <div class="career-stats">${Object.entries(STAT_LABELS)
   .map(
     ([key, label]) => `<span>${label}<b>${save.stats[key as Stat]}</b></span>`,
   )
   .join("")}</div></div>`;
}

function progress(label: string, value: number, target: number) {
  const ok = value >= target;
  return `<span class="career-check">${mark(ok)} ${label} ${number(value)} / ${number(target)} ${ok ? "" : `<b>還差 ${number(target - value)}</b>`}
 <progress aria-label="${label}" value="${Math.min(target, value)}" max="${target}"></progress></span>`;
}

function checklist(entry: Career, links: boolean) {
  const { job, prior, required, remaining, attributes, examBlocked } = entry;
  return `${job.examLocked ? `<span>${mark(!examBlocked)} ${examBlocked ? "聯考未錄取，此為知識型職業" : "符合知識型職業學歷要求"}</span>` : ""}
 ${
   prior.length
     ? `<strong>${mark(!remaining)} 前置職業任 ${required} 種（已達 ${entry.completed} 種）</strong>
 ${prior.map(({ name, level, highest }) => `<span>${mark(highest >= level)} ${links ? `<button data-target="${name}">${name}</button>` : name} Lv.${level} ・ ${highest ? `最高 Lv.${highest}${highest < level ? `，差 ${level - highest} 級` : ""}` : "尚未任職"}</span>`).join("")}`
     : ""
 }
 ${attributes.map((a) => progress(a.label, a.value, a.target)).join("")}
 ${!attributes.length && !prior.length ? (job.tier ? "✅ 無額外條件" : "起始職業，轉出後無法轉回") : ""}`;
}

function badge(e: Career) {
  if (e.active) return "現職";
  if (!e.job.tier) return "起始職業";
  if (e.ready) return "可轉職";
  if (e.job.tier >= 4) return e.restriction;
  if (e.examBlocked) return "學歷受限";
  return `${e.remaining ? "前置未達・" : ""}差 ${e.missing} 項條件`;
}

export function showCareers(
  app: HTMLElement,
  save: Save,
  mode: "tree" | "chooseJob",
) {
  const tree = mode === "tree";
  const { entries, successors, byName, route, next, nearest } =
    careerPaths(save);
  const available = entries.filter((e) => e.ready);
  const dialog = document.createElement("dialog");
  dialog.className = "board-dialog chenxi-tree";
  dialog.setAttribute("aria-labelledby", "career-title");
  const portrait = (job: ChenxiJob) =>
    jobArt(job.name, save.gender, "portrait").url;
  const related = (job: ChenxiJob) => majorMatchesJob(save.major, job.name);
  function card(e: Career) {
    const { job, sources } = e;
    const to = successors(job.name).map((c) => c.job.name);
    const flow = `${sources.length ? `<span>由 ${sources.join("、")}${e.required ? `（任 ${e.required}）` : ""}</span>` : ""}
   ${to.length ? `<span>→ ${to.join("、")}</span>` : ""}`;
    return `<li><button class="career-card" aria-label="${job.name}" aria-description="${badge(e)}" data-job="${job.name}" data-state="${e.active ? "active" : e.ready ? "ready" : e.remaining || e.examBlocked || job.tier >= 4 ? "locked" : "near"}">
     <img width="56" height="56" alt="" ${tree ? "data-src" : "src"}="${portrait(job)}">
     <span><strong>${job.name}</strong> ${tree ? "" : tiers[job.tier]} <em>${badge(e)}</em>${related(job) ? " ・ 科系相關" : ""}</span>
     <span class="career-meta">${
       tree
         ? `${job.stats ? `<span>${e.attributes.map((a) => a.label).join("、")}各 ${e.attributes[0].target}</span>` : ""}${flow}${e.examBlocked && job.tier < 4 ? `<span>${e.restriction}</span>` : ""}`
         : e.ready
           ? benefits(job)
           : checklist(e, false)
     }</span>
     </button></li>`;
  }
  function group(title: string, items: Career[]) {
    return `<section><h3>${title}</h3><ul>${items.map(card).join("")}</ul></section>`;
  }
  const challenges = entries
    .filter(
      (e) =>
        !e.ready &&
        !e.active &&
        e.job.tier > 0 &&
        (next.includes(e) ||
          e.job.tier === byName(save.chenxi.job).job.tier + 1),
    )
    .sort(
      (a, b) =>
        Number(next.includes(b)) - Number(next.includes(a)) || nearest(a, b),
    );
  dialog.innerHTML = `<header><h2 id="career-title">${tree ? "晨曦市轉職樹" : "選擇新職業"}</h2><button data-close autofocus>${tree ? "關閉" : "返回升遷"}</button></header>
 <div class="career-body"><div class="chenxi-tree-list" tabindex="0" role="region" aria-label="職業清單">
 ${summary(save)}
 ${tree ? `<nav>${["全部路線", `立即可轉（${available.length}）`, "我的下一步"].map((label, i) => `<button data-filter="${i}" aria-pressed="${!i}">${label}</button>`).join("")}</nav>` : "<p>點選職業預覽，確認轉職後從 Lv.1 開始。</p>"}
 <div class="career-groups"></div></div>
 <aside hidden tabindex="-1"></aside></div>`;
  const groups = dialog.querySelector<HTMLElement>(".career-groups")!;
  const list = dialog.querySelector<HTMLElement>(".chenxi-tree-list")!;
  const panel = dialog.querySelector("aside")!;
  const observer = new IntersectionObserver(
    (items) => {
      for (const { target, isIntersecting } of items) {
        if (!isIntersecting || !(target instanceof HTMLImageElement)) continue;
        target.src = target.dataset.src!;
        observer.unobserve(target);
      }
    },
    { root: list },
  );
  function render(filter = 0) {
    observer.disconnect();
    groups.innerHTML = tree
      ? filter === 0
        ? tiers
            .map((name, i) =>
              group(
                name,
                entries.filter((e) => e.job.tier === i),
              ),
            )
            .join("")
        : filter === 1
          ? group("到職業格即可轉職", available) +
            (available.length ? "" : "目前沒有可轉職業，請查看「我的下一步」。")
          : group("我的下一步 ・ 優先顯示接近達標的職業", next)
      : group("現在可以轉職", available) +
        (available.length ? "" : "目前沒有其他可轉的職業。請先補足下方條件。") +
        group("尚差條件的進階職業", challenges) +
        (challenges.length ? "" : "已符合所有下一步的條件。");
    groups
      .querySelectorAll("img[data-src]")
      .forEach((img) => observer.observe(img));
    list.scrollTop = 0;
  }
  let selected: Career | undefined;
  let origin: HTMLButtonElement | undefined;
  function detail(e: Career) {
    selected = e;
    const { job } = e;
    const path = route(e);
    groups
      .querySelectorAll<HTMLButtonElement>("[data-job]")
      .forEach((button) => {
        const item = byName(button.dataset.job!);
        button.classList.toggle("on-route", path.has(item));
        button.setAttribute("aria-pressed", String(item === e));
      });
    panel.hidden = false;
    groups
      .querySelector("[aria-pressed=true]")
      ?.scrollIntoView({ block: "nearest" });
    const steps = [...path].map(([step, level]) => {
      const label = step.job.name + (level ? ` Lv.${level}` : "");
      return `<button data-target="${step.job.name}">${label}</button>`;
    });
    panel.innerHTML = `<button data-back>← 返回清單</button>
   <div class="career-preview"><img alt="${job.name}立繪" data-stand src="${jobArt(job.name, save.gender, "stand").url}">
   <div><h3>${job.name} ・ ${tiers[job.tier]}</h3>${badge(e)}<p>${benefits(job)}</p></div></div>
   ${e.ready ? (tree ? "<b>停在職業格時選「轉職」即可任職。</b>" : `<button data-confirm>確認轉職為${job.name} ・ Lv.1</button>`) : ""}
   <p>必殺技 ・ ${job.specials.map((s) => s.name).join("、")}</p>
   ${related(job) ? "<b>科系相關 ・ 升職機率提高</b>" : ""}
   ${steps.length > 1 ? `<h3>建議任職順序</h3><div class="career-route">${steps.join(" → ")}</div>` : ""}
   <h3>轉職條件</h3>
   ${job.tier >= 4 ? "<b>之後開放 ・ 目前僅供預覽</b>" : ""}
   ${checklist(e, true)}
   ${job.finalRequirements ? progress("現金", save.cash, job.finalRequirements.cash) : ""}`;
    panel.scrollTop = 0;
    panel.focus({ preventScroll: true });
  }
  function back() {
    panel.hidden = true;
    groups
      .querySelectorAll(".on-route")
      .forEach((b) => b.classList.remove("on-route"));
    groups
      .querySelector("[aria-pressed=true]")
      ?.setAttribute("aria-pressed", "false");
    origin?.focus({ preventScroll: true });
    origin?.scrollIntoView({ block: "nearest" });
    origin = undefined;
    selected = undefined;
  }
  dialog.addEventListener(
    "error",
    ({ target }) => {
      if (!(target instanceof HTMLImageElement)) return;
      const fallback = jobArt(
        "",
        save.gender,
        target.hasAttribute("data-stand") ? "stand" : "portrait",
      ).url;
      if (target.getAttribute("src") !== fallback) target.src = fallback;
    },
    true,
  );
  dialog.onclick = (event) => {
    const button = (event.target as HTMLElement).closest("button");
    if (!button) return;
    const { job, target, filter } = button.dataset;
    if (job) {
      origin = button;
      detail(byName(job));
    } else if (target) detail(byName(target));
    else if (filter !== undefined) {
      back();
      dialog
        .querySelectorAll("[data-filter]")
        .forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
      render(Number(filter));
      button.focus();
    } else if (button.hasAttribute("data-back")) back();
    else if (button.hasAttribute("data-close")) dialog.close();
    else if (button.hasAttribute("data-confirm") && selected?.ready && !tree)
      dialog.close(selected.job.name);
  };
  dialog.oncancel = (event) => {
    if (!panel.hidden) {
      event.preventDefault();
      back();
    }
  };
  render();
  app.querySelector(".stage")!.append(dialog);
  return new Promise<ChenxiJob | undefined>((resolve) => {
    dialog.onclose = () => {
      observer.disconnect();
      dialog.remove();
      resolve(available.find((e) => e.job.name === dialog.returnValue)?.job);
    };
    openAudioDialog(dialog);
  });
}
