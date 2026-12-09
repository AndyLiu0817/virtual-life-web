import type { Scene } from "../data/chenxi-story-script";
import { sceneArt } from "../event-view";
import { expandScript, type ScriptVars } from "../game/chenxi-story";
import { npcPortrait } from "./npc-art";
import { shadowExpression, shadowPortrait } from "./shadow-art";
import "./script-player.css";

export { fillScript } from "../game/chenxi-story";

export async function playScript(
  app: HTMLElement,
  scene: Scene,
  vars: ScriptVars,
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
    const backdrop = img.cloneNode() as HTMLImageElement;
    backdrop.className = "chenxi-script-backdrop";
    art.append(backdrop, img);
  } else {
    art.innerHTML = sceneArt(scene.scene);
  }
  const next = dialog.querySelector<HTMLButtonElement>(".chenxi-script-next")!;
  const speaker = dialog.querySelector<HTMLElement>(".chenxi-script-speaker")!;
  const copy = dialog.querySelector<HTMLElement>(".chenxi-script-text")!;
  let portrait: HTMLImageElement | undefined;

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
        copy.textContent = text;
        next.dataset.letter = String(who === "信");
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
      dialog.showModal();
      next.focus();
    });
  } finally {
    dialog.close();
    dialog.remove();
  }
}
