const storageKey = "virtual-life-web.battle";

export function battleTimerEnabled() {
  try {
    const settings = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    return settings?.timer !== false;
  } catch {
    return true;
  }
}

export function setBattleTimerEnabled(timer: boolean) {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ timer }));
  } catch {
    // The game remains playable when storage is unavailable.
  }
}
