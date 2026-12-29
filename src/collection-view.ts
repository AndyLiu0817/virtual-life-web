import { openAudioDialog } from "./audio";
import { beastArtUrl, beastSprite } from "./battle-art";
import { cardFace, cardThumbnail } from "./battle-card-face";
import { bossArt } from "./boss-art";
import { jobArt } from "./chenxi-job-art";
import { battleCards } from "./data/battle-cards";
import { beasts, beastStats } from "./data/beasts";
import { bossTuning } from "./data/boss-tuning";
import { freshman } from "./data/chenxi-jobs";
import { mapCards } from "./data/map-cards";
import { schoolCardArt } from "./event-view";
import {
  collectionAchievements,
  collectionBattleCardIds,
  collectionBeastIds,
  collectionEndings,
  collectionJobs,
  collectionMapCardIds,
  collectionSchoolCards,
  collectionStorage,
  type CollectionRecord,
} from "./game/collection";
import { chenxiCosmetics } from "./data/chenxi-plus-tuning";
import { galleryRecord } from "./game/main-story";
import type { Save } from "./game/saves";
import { mapCardFace, mapCardThumbnail } from "./map-card-face";
import { cgPicture, portraitCg, type CgPair } from "./portrait-art";
import { graduationCg, worldMapCg } from "./story-view";
import firstJob from "../art/cg_first_job_final.jpg";
import closeArt from "../art/hud/close-normal-1.webp";
import "./collection-view.css";

const storage = () => window.localStorage;
const collection = collectionStorage(storage);
const pendingToasts: string[] = [];
let toast: HTMLElement | undefined;

function showNextToast() {
  const name = pendingToasts.shift();
  if (!name) return;
  toast = document.createElement("div");
  toast.className = "achievement-toast";
  toast.setAttribute("aria-live", "polite");
  toast.setAttribute("popover", "manual");
  document.body.append(toast);
  toast.showPopover?.();
  toast.textContent = `成就解鎖：${name}`;
  window.setTimeout(() => {
    toast?.remove();
    toast = undefined;
    showNextToast();
  }, 2500);
}

export function updateCollection(
  saves: readonly Save[] = [],
  increments?: Partial<CollectionRecord["stats"]>,
) {
  const { record, unlocked } = collection.update(
    saves,
    galleryRecord(storage),
    increments,
  );
  pendingToasts.push(...unlocked.map(({ name }) => name));
  if (!toast) showNextToast();
  return record;
}

type Gender = Save["gender"];
type Entry = {
  name: string;
  unlocked: boolean;
  art?: string;
  detailArt?: string;
  note?: string;
  schoolId?: string;
  introductory?: boolean;
};
const tabs = ["靈獸", "卡片", "職業", "結局", "成就", "外觀"] as const;
const cardTabs = ["戰鬥卡", "地圖卡", "收集卡"] as const;
const thumbnail = (src: string) =>
  `<img src="${src}" alt="" loading="lazy" decoding="async">`;

function endingArt(id: keyof typeof collectionEndings, gender: Gender): CgPair {
  switch (id) {
    case "ending-exam-fail":
      return { landscape: firstJob, portrait: portraitCg("cg_first_job") };
    case "ending-graduate":
      return graduationCg(gender);
    case "ending-true":
      return worldMapCg;
    case "ending-chenxi-clear":
      return { landscape: bossArt(bossTuning.art.continuation) };
    case "ending-ordinary":
      return { landscape: bossArt(bossTuning.art.failure) };
  }
}

function entryGroups(record: CollectionRecord, gender: Gender) {
  return {
    靈獸: collectionBeastIds.map((id): Entry => {
      const level = record.beasts[id]?.bestLevel;
      const name = beasts[id].names[0];
      const evolution = beastStats(id, level ?? 1).name;
      const sprite = beastSprite(evolution);
      return {
        name,
        unlocked: level !== undefined,
        art: sprite && thumbnail(beastArtUrl(sprite)),
        note: level === undefined ? undefined : `最高 Lv${level}・${evolution}`,
      };
    }),
    職業: [freshman, ...collectionJobs.map(({ name }) => name)].map(
      (name): Entry => {
        const introductory = name === freshman;
        const level = introductory ? 1 : record.jobs[name];
        return {
          name,
          unlocked: level !== undefined,
          art: thumbnail(jobArt(name, gender, "portrait").url),
          note: level === undefined ? undefined : `最高職級 ${level}`,
          introductory,
        };
      },
    ),
    結局: (
      Object.keys(collectionEndings) as (keyof typeof collectionEndings)[]
    ).map((id): Entry => ({
      name: collectionEndings[id],
      unlocked: record.endings.includes(id),
      art: cgPicture(endingArt(id, gender), "collection-cg"),
      note:
        id === "ending-chenxi-clear" && record.bestChenxiGrade
          ? `最高評價 ${record.bestChenxiGrade}`
          : undefined,
    })),
    成就: collectionAchievements.map(({ id, name, description }): Entry => ({
      name,
      unlocked: record.achievements.includes(id),
      note: description,
    })),
    外觀: (
      Object.entries(chenxiCosmetics) as [
        keyof typeof chenxiCosmetics,
        (typeof chenxiCosmetics)[keyof typeof chenxiCosmetics],
      ][]
    ).map(([id, item]): Entry => ({
      name: item.name,
      unlocked: (record.cosmetics ?? []).includes(id),
      note: item.description,
    })),
  };
}

function cardEntries(record: CollectionRecord, tab: number): Entry[] {
  switch (tab) {
    case 0:
      return collectionBattleCardIds.map((id) => ({
        name: battleCards[id].name,
        unlocked: record.battleCards.includes(id),
        art: cardThumbnail(id),
        detailArt: `<div class="battle-card-face" data-grade="${battleCards[id].grade}">${cardFace(id, false, battleCards[id].description)}</div>`,
      }));
    case 1:
      return collectionMapCardIds.map((id) => ({
        name: mapCards[id].name,
        unlocked: record.mapCards.includes(id),
        art: mapCardThumbnail(id),
        detailArt: mapCardFace(id, true),
      }));
    default:
      return collectionSchoolCards.map(({ id, title }) => ({
        name: title,
        unlocked: record.schoolCards.includes(id),
        schoolId: id,
      }));
  }
}

const escapeText = (value: string) =>
  value.replace(
    /[&<>]/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[char]!,
  );

function closeButton() {
  return `<button class="hud-close collection-close" type="submit" aria-label="關閉"><img src="${closeArt}" alt=""></button>`;
}

function dialog(className: string, headingId: string, html: string) {
  const modal = document.createElement("dialog");
  modal.className = `event-dialog story-dialog ${className}`;
  modal.setAttribute("aria-labelledby", headingId);
  modal.innerHTML = html;
  modal.addEventListener("close", () => modal.remove(), { once: true });
  document.body.append(modal);
  return modal;
}

async function loadSchoolImage(container: HTMLElement, gender: Gender) {
  const src = await schoolCardArt(container.dataset.schoolArt!, gender);
  if (src && container.isConnected) container.innerHTML = thumbnail(src);
}

function artMarkup(entry: Entry, detail = false) {
  if (entry.schoolId)
    return `<span class="collection-art" data-school-art="${entry.schoolId}" aria-hidden="true"></span>`;
  const art = (detail && entry.detailArt) || entry.art;
  return art
    ? `<span class="collection-art" aria-hidden="true">${art}</span>`
    : "";
}

function showEntry(entry: Entry, gender: Gender) {
  const heading = entry.unlocked ? entry.name : "尚未解鎖";
  const modal = dialog(
    "collection-detail",
    "collection-detail-heading",
    `
    <form method="dialog">
      <header class="collection-header">
        <h2 id="collection-detail-heading">${escapeText(heading)}</h2>${closeButton()}
      </header>
      ${entry.unlocked ? artMarkup(entry, true) : ""}
      ${entry.unlocked && entry.note ? `<p>${escapeText(entry.note)}</p>` : ""}
    </form>`,
  );
  openAudioDialog(modal);
  const image = modal.querySelector<HTMLElement>("[data-school-art]");
  if (image) void loadSchoolImage(image, gender);
}

function tabsMarkup(labels: readonly string[], active: number, group: string) {
  return labels
    .map(
      (label, index) =>
        `<button type="button" class="action" data-${group}="${index}" aria-pressed="${index === active}">${label}</button>`,
    )
    .join("");
}

export function showCollection(
  record: CollectionRecord,
  gender: Gender = "girl",
) {
  const groups = entryGroups(record, gender);
  const modal = dialog(
    "collection-dialog",
    "collection-heading",
    `
    <form method="dialog" class="collection-header">
      <h2 id="collection-heading" tabindex="-1">圖鑑</h2>${closeButton()}
    </form>
    <nav class="collection-tabs" aria-label="圖鑑分頁">${tabsMarkup(tabs, 0, "collection-tab")}</nav>
    <nav class="collection-tabs collection-card-tabs" aria-label="卡片分頁" hidden>${tabsMarkup(cardTabs, 0, "card-tab")}</nav>
    <p class="collection-count" aria-live="polite"></p>
    <div class="collection-scroll" role="region" aria-label="圖鑑項目" tabindex="0"><div class="collection-grid"></div></div>`,
  );
  const grid = modal.querySelector<HTMLElement>(".collection-grid")!;
  const scroll = modal.querySelector<HTMLElement>(".collection-scroll")!;
  const count = modal.querySelector<HTMLElement>(".collection-count")!;
  const subnav = modal.querySelector<HTMLElement>(".collection-card-tabs")!;
  const observer = new IntersectionObserver(
    (images) => {
      for (const { target, isIntersecting } of images) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        void loadSchoolImage(target as HTMLElement, gender);
      }
    },
    { root: scroll, rootMargin: "160px 0px" },
  );
  modal.addEventListener("close", () => observer.disconnect(), { once: true });

  let tab = 0;
  let cardTab = 0;
  let entries: Entry[] = [];
  function render() {
    const label = tabs[tab];
    entries = label === "卡片" ? cardEntries(record, cardTab) : groups[label];
    subnav.hidden = label !== "卡片";
    const counted = entries.filter(({ introductory }) => !introductory);
    count.textContent = `已收集 ${counted.filter(({ unlocked }) => unlocked).length}／${counted.length}`;
    observer.disconnect();
    scroll.scrollTop = 0;
    grid.innerHTML = entries
      .map(
        (entry, index) =>
          `<button type="button" class="collection-entry" data-entry="${index}" data-locked="${!entry.unlocked}">
        ${artMarkup(entry)}
        <strong>${entry.unlocked ? escapeText(entry.name) : "？？？"}</strong>
        ${entry.note ? `<small>${escapeText(entry.note)}</small>` : ""}
      </button>`,
      )
      .join("");
    grid
      .querySelectorAll("[data-school-art]")
      .forEach((image) => observer.observe(image));
  }

  modal.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest("button");
    if (!button) return;
    const { collectionTab, cardTab: card, entry } = button.dataset;
    if (entry !== undefined) {
      showEntry(entries[Number(entry)], gender);
      return;
    }
    if (collectionTab === undefined && card === undefined) return;
    if (collectionTab !== undefined) tab = Number(collectionTab);
    if (card !== undefined) cardTab = Number(card);
    button.parentElement
      ?.querySelector('[aria-pressed="true"]')
      ?.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-pressed", "true");
    render();
  });
  render();
  openAudioDialog(modal);
  modal.querySelector<HTMLElement>("#collection-heading")?.focus();
  return new Promise<void>((resolve) =>
    modal.addEventListener("close", () => resolve(), { once: true }),
  );
}
