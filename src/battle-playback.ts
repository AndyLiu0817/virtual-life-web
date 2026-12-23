import { setBattleSpeed } from "./battle-settings";
import { battleSpeeds, type BattleSpeed } from "./data/battle-tuning";

export function playbackControls(speed: BattleSpeed, playing: boolean) {
  return `<div class="battle-utility battle-playback">
    <button type="button" data-playback="speed" aria-label="戰鬥速度" ${playing ? "disabled" : ""}>速度 ${speed}×</button>
    <button type="button" data-playback="skip" aria-label="跳過動畫" ${playing ? "" : "disabled"}>跳過動畫</button>
  </div>`;
}

export function nextBattleSpeed(dialog: HTMLElement, speed: BattleSpeed) {
  const next =
    battleSpeeds[(battleSpeeds.indexOf(speed) + 1) % battleSpeeds.length];
  setBattleSpeed(next);
  dialog.dataset.battleSpeed = String(next);
  dialog.querySelector('[data-playback="speed"]')!.textContent =
    `速度 ${next}×`;
  return next;
}

export function battleEffectSpeed(element: Element) {
  return (
    Number(
      element.closest<HTMLElement>("[data-battle-speed]")?.dataset.battleSpeed,
    ) || 1
  );
}

export function battlePause(
  ms: number,
  speed: BattleSpeed,
  signal: AbortSignal,
) {
  if (signal.aborted) return Promise.resolve();
  return new Promise<void>((resolve) => {
    function done() {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    }
    const timer = window.setTimeout(done, Math.max(1, ms / speed));
    signal.addEventListener("abort", done, { once: true });
  });
}
