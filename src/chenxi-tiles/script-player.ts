import { openAudioDialog } from "../audio";
import type { Scene } from "../data/chenxi-story-script";
import { sceneArt } from "../event-view";
import { hunterBodyImage, hunterBodyIdleReady } from "../hunter-body-art";
import { expandScript, type ScriptVars } from "../game/chenxi-story";
import { npcPortrait } from "./npc-art";
import { shadowExpression, shadowPortrait } from "./shadow-art";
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
  if (vars.background) {
    const img = document.createElement("img");
    img.src = vars.background;
    img.alt = "";
    img.onerror = () => img.remove();
    const backdrop = img.cloneNode() as HTMLImageElement;
    backdrop.className = "chenxi-script-backdrop";
    backdrop.onerror = () => backdrop.remove();
    art.append(backdrop, img);
  } else {
    art.innerHTML = sceneArt(scene.scene);
  }
  if (vars.hunterSilhouette) {
    const silhouette = document.createElement("div");
    silhouette.className = "chenxi-script-hunter";
    silhouette.textContent = "追獵者";
    art.after(silhouette);
    if (scene.id === "boss-transform") {
      const showBody = () => {
        const idle = hunterBodyImage("idle");
        if (!idle || silhouette.parentElement !== dialog) return;
        idle.classList.add("chenxi-script-hunter-body");
        idle.onerror = () => idle.replaceWith(silhouette);
        silhouette.replaceWith(idle);
      };
      showBody();
      if (silhouette.parentElement === dialog)
        void hunterBodyIdleReady().then(() => {
          if (dialog.open) showBody();
        });
    }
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

  function fitCopy() {
    copy.style.fontSize = "";
    const width = copy.clientWidth;
    if (width && copy.scrollWidth > width) {
      const normalSize = parseFloat(getComputedStyle(copy).fontSize);
      copy.style.fontSize = `${(normalSize * (width - 1)) / copy.scrollWidth}px`;
    }
  }

  function showPortrait(url: string | undefined, shadow: boolean) {
    if (!url) {
      if (shadow) {
        portrait?.remove();
        portrait = undefined;
      } else if (portrait) {
        delete portrait.dataset.visible;
      }
      return;
    }
    if (!portrait) {
      portrait = document.createElement("img");
      portrait.className = "chenxi-script-portrait";
      portrait.alt = "";
      portrait.setAttribute("aria-hidden", "true");
      portrait.onerror = () => {
        portrait?.remove();
        portrait = undefined;
      };
      art.after(portrait);
    }
    if (portrait.getAttribute("src") !== url) portrait.src = url;
    portrait.dataset.visible = "true";
  }
  app.append(dialog);
  try {
    await new Promise<void>((resolve) => {
      let index = 0;
      function showLine() {
        const { who, text, protagonist, shadow, expression } = lines[index];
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
        showPortrait(
          shadow
            ? shadowPortrait(shadowExpression(vars.awakened, expression))
            : npcPortrait(protagonist ? undefined : who),
          !!shadow,
        );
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
      next.focus();
    });
  } finally {
    window.removeEventListener("resize", fitCopy);
    dialog.close();
    dialog.remove();
  }
}
