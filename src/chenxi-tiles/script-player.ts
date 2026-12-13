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
  hunterExpression,
  hunterPortrait,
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
  const cgUrl = vars.hunterCg && vars.background;
  const cg = cgUrl ? preloadHunterImage(cgUrl) : undefined;
  const gender = vars.branches?.find(
    (branch) => branch === "male" || branch === "female",
  );
  const storyCgs = gender ? storyCgVariants(scene.id, gender) : undefined;
  const orientation = storyCgs?.portrait ? storyCgOrientation() : undefined;
  const storyCgUrl = () =>
    (orientation?.matches && storyCgs?.portrait) || storyCgs?.landscape;
  let requestedStoryCg = storyCgUrl();
  let displayedStoryCg =
    requestedStoryCg &&
    (await waitForHunterCg(preloadHunterImage(requestedStoryCg)))
      ? requestedStoryCg
      : undefined;
  // Intro plays on the arena while its CG preloads in the background.
  const startsWithCg =
    !isIntro &&
    (cg?.status === "ready" ||
      (cg?.status === "pending" && (await waitForHunterCg(cg))));
  const background =
    displayedStoryCg ??
    (startsWithCg || !vars.hunterCg ? vars.background : vars.hunterCg.fallback);

  const dialog = document.createElement("dialog");
  dialog.className = "chenxi-script";
  dialog.dataset.scene = scene.id;
  dialog.dataset.mood = scene.mood ?? "";
  if (startsWithCg || displayedStoryCg) dialog.dataset.cg = "true";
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
  function backgroundImage(url: string) {
    const img = document.createElement("img");
    img.alt = "";
    img.onerror = () => img.remove();
    img.src = url;
    return img;
  }
  function fallBackFromStoryCg() {
    displayedStoryCg = undefined;
    delete dialog.dataset.cg;
    art.innerHTML = sceneArt(scene.scene);
    if (dialog.open && index < lines.length) showCast();
  }
  function showBackground(url: string, storyCg: boolean) {
    const img = backgroundImage(url);
    const backdrop = img.cloneNode() as HTMLImageElement;
    backdrop.className = "chenxi-script-backdrop";
    backdrop.onerror = () => backdrop.remove();
    if (storyCg) {
      img.onerror = backdrop.onerror = () => {
        if (img.parentElement === art) fallBackFromStoryCg();
      };
    }
    art.replaceChildren(backdrop, img);
  }

  let storyCgRequest = 0;
  async function updateStoryCg() {
    const url = storyCgUrl();
    if (!url || url === requestedStoryCg) return;
    requestedStoryCg = url;
    const request = ++storyCgRequest;
    if (url === displayedStoryCg) return;
    // The dialogue is already interactive while the next version decodes.
    const preload = preloadHunterImage(url);
    await preload.done;
    if (request !== storyCgRequest || !dialog.open || !dialog.isConnected)
      return;
    if (preload.status !== "ready") {
      fallBackFromStoryCg();
      return;
    }
    displayedStoryCg = url;
    dialog.dataset.cg = "true";
    showBackground(url, true);
  }

  if (background) showBackground(background, !!displayedStoryCg);
  else art.innerHTML = sceneArt(scene.scene);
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

  function showEntranceCg(url: string) {
    const img = backgroundImage(url);
    img.className = "chenxi-script-cg-enter";
    const backdrop = backgroundImage(url);
    backdrop.className = "chenxi-script-backdrop chenxi-script-cg-enter";
    // Keep the arena behind the incoming CG for the duration of the fade.
    if (background && art.lastElementChild)
      art.lastElementChild.replaceWith(img);
    else art.append(img);
    img.before(backdrop);
    dialog.dataset.cg = "true";
    portrait?.remove();
    portrait = undefined;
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
    if (onStage && portrait?.getAttribute("src") === onStage.url) return;
    portrait?.remove();
    portrait = undefined;
    if (!onStage) return;
    const { kind, url } = onStage;
    const image = backgroundImage(url);
    image.className = "chenxi-script-portrait";
    if (kind === "cutout") image.dataset.cutout = "true";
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
    if (hidesStoryCast(scene.id, dialog.dataset.cg)) return;
    if (transformation !== -1 && index >= transformation) return;
    if (isVictory) {
      showDefeatedHunter();
      if (index < 7) return;
    }
    const line = lines[index];
    const { who, text, protagonist, partner } = line;
    const human = vars.hunterHuman && arrival !== -1 && index >= arrival;
    if (human && who === "追獵者" && !protagonist && !partner) {
      const url = hunterPortrait(hunterExpression(text));
      const ready =
        url &&
        !failedPortraits.has(url) &&
        preloadHunterImage(url).status === "ready";
      showPortrait(ready ? { url, kind: "hunter" } : undefined);
      showHuman(!ready);
      return;
    }
    const nextPortrait = storyPortrait(line, vars, onStage);
    if (human) showHuman(nextPortrait.kind !== "hunter");
    showPortrait(nextPortrait);
  }

  let removalObserver: MutationObserver | undefined;
  app.append(dialog);
  try {
    await new Promise<void>((resolve) => {
      function showLine() {
        const { who, text } = lines[index];
        if (isIntro && index === arrival && cgUrl && cg?.status === "ready")
          showEntranceCg(cgUrl);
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
        next.dataset.letter = String(who === "信");
        fitCopy();
        showCast();
      }
      function advance() {
        index += 1;
        if (index === lines.length) resolve();
        else showLine();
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
      next.focus();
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
