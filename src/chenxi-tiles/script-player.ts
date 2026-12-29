import { openAudioDialog } from "../audio";
import type { Scene } from "../data/chenxi-story-script";
import { sceneArt } from "../event-view";
import {
  hunterBodyImage,
  hunterBodyReady,
  preloadHunterBody,
} from "../hunter-body-art";
import { expandScript, type ScriptVars } from "../game/chenxi-story";
import { storyCgOrientation, storyCgVariants } from "./clue-art";
import {
  hunterArrival,
  hunterStand,
  hunterTransformation,
  preloadHunterHuman,
  preloadHunterImage,
  waitForHunterCg,
} from "./hunter-art";
import {
  hidesStoryCast,
  storyPortrait,
  type StoryPortrait,
} from "./story-cast";
import { letterRuns, letterSheet } from "./letter";
import { createNightMarketCast } from "./night-market-cast";
import "./script-player.css";

export { fillScript } from "../game/chenxi-story";

export async function playScript(
  app: HTMLElement,
  scene: Scene,
  vars: ScriptVars,
  music?: Parameters<typeof openAudioDialog>[2],
): Promise<void> {
  const lines = expandScript(scene, vars);
  if (!lines.length) return;
  const letters = new Map(
    letterRuns(lines).map(({ start, end }) => [start, end]),
  );
  const isIntro = scene.id === "boss-intro";
  const isVictory = scene.id === "boss-victory";
  if (isVictory) preloadHunterBody();
  const arrival = isIntro
    ? lines.findIndex(({ text }) => text.startsWith(hunterArrival))
    : 0;
  const transformation =
    scene.id === "boss-transform"
      ? lines.findIndex(({ text }) => text.startsWith(hunterTransformation))
      : -1;
  const humanPreloads = vars.hunterHuman ? preloadHunterHuman() : [];
  const gender = vars.branches?.find(
    (branch) => branch === "male" || branch === "female",
  );
  const storyCgs = gender ? storyCgVariants(scene.id, gender) : undefined;
  const landscapeCg = storyCgs?.landscape ?? vars.background;
  const portraitCg =
    storyCgs?.portrait ?? vars.hunterCg?.portrait ?? vars.backgroundPortrait;
  const isStoryCg = Boolean(storyCgs || vars.hunterCg);
  const responsive = isStoryCg || Boolean(portraitCg);
  const orientation = portraitCg ? storyCgOrientation() : undefined;
  const fallback =
    vars.hunterCg?.fallback ?? (isStoryCg ? undefined : vars.background);
  const selectedCg = () => (orientation?.matches && portraitCg) || landscapeCg;

  async function readyCg(
    url: string,
    allowLandscape = true,
  ): Promise<string | undefined> {
    const preload = preloadHunterImage(url);
    if (await waitForHunterCg(preload)) return url;
    if (
      allowLandscape &&
      url === portraitCg &&
      landscapeCg &&
      preload.status === "failed"
    ) {
      return readyCg(landscapeCg, false);
    }
  }

  const initialCg = responsive ? selectedCg() : undefined;
  // Intro starts on the arena while its CG preloads.
  let displayedCg: string | undefined;
  if (initialCg) {
    if (isIntro) preloadHunterImage(initialCg);
    else displayedCg = await readyCg(initialCg);
  }

  const dialog = document.createElement("dialog");
  dialog.className = "chenxi-script";
  dialog.dataset.scene = scene.id;
  dialog.dataset.mood = scene.mood ?? "";
  dialog.setAttribute("aria-label", "劇情對話");
  dialog.innerHTML = `
    <div class="chenxi-script-art"></div>
    <button type="button" class="chenxi-script-skip">跳過</button>
    <button type="button" class="chenxi-script-next">
      <span class="chenxi-script-speaker"></span>
      <span class="chenxi-script-text" aria-live="polite"></span>
      <span class="chenxi-script-advance" aria-hidden="true">▼</span>
    </button>`;
  const art = dialog.querySelector(".chenxi-script-art")!;
  const nightMarketCast = createNightMarketCast(scene.id, vars);
  if (nightMarketCast) art.after(nightMarketCast.stage);
  function backgroundImage(url: string) {
    const img = document.createElement("img");
    img.alt = "";
    img.onerror = () => img.remove();
    img.src = url;
    return img;
  }
  function showFallback() {
    displayedCg = undefined;
    art.removeAttribute("style");
    delete dialog.dataset.cg;
    delete dialog.dataset.cgOrientation;
    if (fallback) showBackground(fallback);
    else art.innerHTML = sceneArt(scene.scene);
    if (dialog.open && index < lines.length) {
      if (transformation !== -1 && index >= transformation) showBeast();
      else showCast();
    }
  }

  function showBackground(url: string, cg = false, entrance = false) {
    const img = backgroundImage(url);
    const backdrop = img.cloneNode() as HTMLImageElement;
    backdrop.className = "chenxi-script-backdrop";
    backdrop.onerror = () => backdrop.remove();
    if (cg) {
      displayedCg = url;
      dialog.dataset.cgOrientation =
        url === portraitCg ? "portrait" : "landscape";
      if (isStoryCg) dialog.dataset.cg = "true";
      if (entrance) {
        if (fallback)
          art.setAttribute(
            "style",
            `background: center 40% / cover url("${fallback}")`,
          );
        img.classList.add("chenxi-script-cg-enter");
        backdrop.classList.add("chenxi-script-cg-enter");
        portrait?.remove();
        portrait = undefined;
      }
      img.onerror = backdrop.onerror = async () => {
        if (img.parentElement !== art || !dialog.open) return;
        const request = ++cgRequest;
        const alternative =
          url === portraitCg && landscapeCg
            ? await readyCg(landscapeCg, false)
            : undefined;
        if (request !== cgRequest || img.parentElement !== art || !dialog.open)
          return;
        if (alternative) showBackground(alternative, true);
        else showFallback();
      };
      hunterFigure?.remove();
      hunterFigure = undefined;
    }
    if (!entrance) art.removeAttribute("style");
    art.replaceChildren(backdrop, img);
  }

  let cgRequest = 0;
  let requestedCg = initialCg;
  async function updateStoryCg() {
    const url = selectedCg();
    if (!url || url === requestedCg) return;
    requestedCg = url;
    const request = ++cgRequest;
    if (isIntro && (arrival < 0 || index < arrival)) {
      preloadHunterImage(url);
      return;
    }
    if (url === displayedCg) return;
    // Keep the current beat interactive while the next version decodes.
    const ready = await readyCg(url);
    if (request !== cgRequest || !dialog.open || !dialog.isConnected) return;
    if (ready) showBackground(ready, true);
    else showFallback();
  }

  if (vars.illustration) {
    const picture = document.createElement("img");
    picture.className = "chenxi-script-illustration";
    picture.src = vars.illustration;
    picture.alt = "";
    picture.onerror = () => picture.remove();
    art.after(picture);
  }
  if (vars.subtitle) {
    const title = document.createElement("div");
    title.className = "chenxi-script-subtitle";
    title.append(vars.subtitle);
    if (vars.shadowTrueName) {
      const name = document.createElement("span");
      name.textContent = vars.shadowTrueName;
      title.append(name);
    }
    art.after(title);
  }
  const next = dialog.querySelector<HTMLButtonElement>(".chenxi-script-next")!;
  const speaker = dialog.querySelector<HTMLElement>(".chenxi-script-speaker")!;
  const copy = dialog.querySelector<HTMLElement>(".chenxi-script-text")!;
  let portrait: HTMLImageElement | undefined;
  let onStage: StoryPortrait | undefined;
  let hunterFigure: HTMLElement | undefined;
  let defeatedHunter: HTMLImageElement | undefined;
  let standFailed = false;
  const failedPortraits = new Set<string>();
  let index = 0;
  let activeLetter: { end: number; sheet: HTMLElement } | undefined;

  function openLetter(end: number) {
    const { paragraphs, signature } = letterSheet(lines.slice(index, end + 1));
    const sheet = document.createElement("section");
    sheet.className = "chenxi-script-letter";
    sheet.setAttribute("role", "group");
    sheet.setAttribute("aria-label", "信件");
    sheet.tabIndex = -1;
    for (const text of paragraphs) {
      const paragraph = document.createElement("p");
      paragraph.textContent = text;
      sheet.append(paragraph);
    }
    if (signature) {
      const sign = document.createElement("p");
      sign.className = "chenxi-script-letter-sign";
      sign.textContent = signature;
      sheet.append(sign);
    }
    const hint = document.createElement("p");
    hint.className = "chenxi-script-letter-hint";
    hint.textContent = "點一下繼續 ▼";
    sheet.append(hint);
    activeLetter = { end, sheet };
    dialog.dataset.letter = "open";
    next.hidden = true;
    dialog.append(sheet);
    if (dialog.open) sheet.focus();
  }

  function silhouette() {
    const placeholder = document.createElement("div");
    placeholder.className = "chenxi-script-hunter";
    placeholder.textContent = "追獵者";
    return placeholder;
  }

  function showHuman(visible: boolean) {
    const url = hunterStand();
    const status =
      url && !standFailed ? preloadHunterImage(url).status : "failed";
    if (status === "pending") return;
    if (!hunterFigure) {
      if (status === "ready" && url) {
        const stand = new Image();
        stand.className = "chenxi-script-hunter-stand";
        stand.alt = "";
        stand.setAttribute("aria-hidden", "true");
        stand.onerror = () => {
          standFailed = true;
          stand.remove();
          if (hunterFigure !== stand || !dialog.open) return;
          hunterFigure = undefined;
          showCast();
        };
        stand.src = url;
        hunterFigure = stand;
      } else hunterFigure = silhouette();
      hunterFigure.dataset.side = "left";
      art.after(hunterFigure);
    }
    hunterFigure.dataset.visible = String(visible);
  }

  function showBeast() {
    hunterFigure?.remove();
    portrait?.remove();
    portrait = undefined;
    onStage = undefined;
    const placeholder = silhouette();
    hunterFigure = placeholder;
    placeholder.dataset.visible = "true";
    art.after(placeholder);

    function showBody() {
      const idle = hunterBodyImage("idle");
      if (!idle || placeholder.parentElement !== dialog) return;
      idle.classList.add("chenxi-script-hunter-body");
      idle.onerror = () => idle.replaceWith(placeholder);
      placeholder.replaceWith(idle);
      hunterFigure = idle;
    }
    showBody();
    if (placeholder.parentElement === dialog)
      void hunterBodyReady("idle").then(() => {
        if (dialog.open) showBody();
      });
  }

  function showDefeatedHunter() {
    if (index >= 7) {
      defeatedHunter?.remove();
      return;
    }
    if (defeatedHunter) return;
    const image = hunterBodyImage("defeat");
    if (!image) return;
    delete image.dataset.hunterBody;
    image.className = "chenxi-script-hunter-body chenxi-script-hunter-defeat";
    image.onerror = () => image.remove();
    art.after(image);
    defeatedHunter = image;
  }

  if (displayedCg) showBackground(displayedCg, true);
  else showFallback();

  async function showEntranceCg() {
    const url = selectedCg();
    if (!url) return;
    if (preloadHunterImage(url).status === "ready") {
      showBackground(url, true, true);
      return;
    }
    const request = ++cgRequest;
    const ready = await readyCg(url);
    if (request === cgRequest && ready && dialog.open && dialog.isConnected)
      showBackground(ready, true, true);
  }

  function fitCopy() {
    copy.style.fontSize = "";
    const width = copy.clientWidth;
    if (width && copy.scrollWidth > width) {
      const normalSize = parseFloat(getComputedStyle(copy).fontSize);
      copy.style.fontSize = `${(normalSize * (width - 1)) / copy.scrollWidth}px`;
    }
  }

  function showPortrait(nextPortrait?: StoryPortrait) {
    onStage =
      nextPortrait && !failedPortraits.has(nextPortrait.url)
        ? nextPortrait
        : undefined;
    if (
      onStage &&
      portrait?.getAttribute("src") === onStage.url &&
      portrait.dataset.side === onStage.side
    )
      return;
    portrait?.remove();
    portrait = undefined;
    if (!onStage) return;
    const { kind, url } = onStage;
    const image = backgroundImage(url);
    image.className = "chenxi-script-portrait";
    image.dataset.side = onStage.side;
    if (kind === "cutout" || kind === "partner") image.dataset.cutout = "true";
    if (kind === "partner") image.dataset.partner = "true";
    if (kind === "fullbody") image.dataset.fullbody = "true";
    image.setAttribute("aria-hidden", "true");
    image.dataset.visible = "true";
    image.onerror = () => {
      failedPortraits.add(url);
      image.remove();
      if (portrait !== image) return;
      portrait = undefined;
      onStage = undefined;
      if (kind === "hunter" && dialog.open && index < lines.length) showCast();
    };
    portrait = image;
    art.after(image);
  }
  function showCast() {
    if (activeLetter || hidesStoryCast(scene.id, dialog.dataset.cg)) return;
    if (transformation !== -1 && index >= transformation) return;
    if (isVictory) {
      showDefeatedHunter();
      if (index < 7) return;
    }
    const line = lines[index];
    if (nightMarketCast) {
      nightMarketCast.show(line);
      return;
    }
    const human = vars.hunterHuman && arrival !== -1 && index >= arrival;
    if (human && isIntro && index === arrival) {
      // The arriving hunter takes the left slot from the previous speaker.
      showPortrait();
      showHuman(true);
      return;
    }
    const nextPortrait = storyPortrait(line, vars, onStage);
    if (human && nextPortrait.kind === "hunter") {
      const ready =
        !failedPortraits.has(nextPortrait.url) &&
        preloadHunterImage(nextPortrait.url).status === "ready";
      showPortrait(ready ? nextPortrait : undefined);
      showHuman(!ready);
      return;
    }
    if (human) showHuman(nextPortrait.side === "right" && !vars.illustration);
    showPortrait(nextPortrait);
  }

  let removalObserver: MutationObserver | undefined;
  app.append(dialog);
  try {
    await new Promise<void>((resolve) => {
      function showLine() {
        const letterEnd = letters.get(index);
        if (letterEnd !== undefined) {
          openLetter(letterEnd);
          return;
        }
        const { who, text } = lines[index];
        if (isIntro && index === arrival) void showEntranceCg();
        if (index === transformation && dialog.dataset.cg !== "true")
          showBeast();
        speaker.hidden = !who || who === "旁白";
        speaker.textContent = speaker.hidden ? "" : who;
        const parts =
          text.match(
            /(?:\d+ +[隻張場回級秒分元個次歲天年]|[^，。、；：！？\s])+[，。、；：！？]*|[，。、；：！？]+|\s+/gu,
          ) ?? [];
        copy.replaceChildren(
          ...parts.flatMap((part, index) => {
            if (/^\s+$/u.test(part))
              return [part, document.createElement("wbr")];
            const phrase = document.createElement("span");
            phrase.className = "chenxi-script-phrase";
            phrase.textContent = part;
            return index && /[，。、；：！？]$/u.test(parts[index - 1])
              ? [document.createElement("wbr"), phrase]
              : [phrase];
          }),
        );
        fitCopy();
        showCast();
      }
      function advance() {
        const letter = activeLetter;
        index = (letter?.end ?? index) + 1;
        if (letter) {
          letter.sheet.remove();
          activeLetter = undefined;
          delete dialog.dataset.letter;
          next.hidden = false;
        }
        if (index === lines.length) resolve();
        else {
          showLine();
          if (letter) next.focus();
        }
      }
      dialog.oncancel = (event) => event.preventDefault();
      dialog.onkeydown = (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        if (event.target === dialog.querySelector(".chenxi-script-skip"))
          return;
        event.preventDefault();
        if (!event.repeat) advance();
      };
      dialog.onclick = advance;
      dialog.querySelector<HTMLButtonElement>(".chenxi-script-skip")!.onclick =
        (event) => {
          event.stopPropagation();
          resolve();
        };
      showLine();
      if (music) openAudioDialog(dialog, "dialog_open", music);
      else dialog.showModal();
      fitCopy();
      window.addEventListener("resize", fitCopy);
      if (orientation) {
        dialog.addEventListener("close", () => resolve(), { once: true });
        removalObserver = new MutationObserver(() => {
          if (!dialog.isConnected) resolve();
        });
        removalObserver.observe(app.ownerDocument, {
          childList: true,
          subtree: true,
        });
        orientation.addEventListener("change", updateStoryCg);
        void updateStoryCg();
      }
      (activeLetter?.sheet ?? next).focus();
      if (isVictory && !defeatedHunter)
        void hunterBodyReady("defeat").then(() => {
          if (dialog.open && index < 7) showDefeatedHunter();
        });
      for (const preload of humanPreloads) {
        if (preload.status !== "pending") continue;
        void preload.done.then(() => {
          if (dialog.open && index < lines.length) showCast();
        });
      }
    });
  } finally {
    orientation?.removeEventListener("change", updateStoryCg);
    removalObserver?.disconnect();
    window.removeEventListener("resize", fitCopy);
    dialog.close();
    dialog.remove();
  }
}
