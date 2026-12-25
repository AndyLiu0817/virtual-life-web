import { battleSpeeds, type BattleSpeed } from "./data/battle-tuning";

const storageKey = "virtual-life-web.battle";

function readSettings(): { timer: boolean; speed: BattleSpeed } {
  try {
    const settings = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    return {
      timer: settings?.timer !== false,
      speed: battleSpeeds.find((speed) => speed === settings?.speed) ?? 1,
    };
  } catch {
    return { timer: true, speed: 1 };
  }
}

function writeSettings(update: Partial<ReturnType<typeof readSettings>>) {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ ...readSettings(), ...update }),
    );
  } catch {
    // The game remains playable when storage is unavailable.
  }
}

export function battleTimerEnabled() {
  return readSettings().timer;
}

export function setBattleTimerEnabled(timer: boolean) {
  writeSettings({ timer });
}

export function battleSpeed() {
  return readSettings().speed;
}

export function setBattleSpeed(speed: BattleSpeed) {
  writeSettings({ speed });
}
