import { expect, test, vi } from "vitest";
import { beastSprite } from "../src/battle-art";
import { chooseBeast } from "../src/battle-view";
import { beasts, isPlayerBeast, starters } from "../src/data/beasts";

vi.mock("../src/audio", () => ({ openAudioDialog() {} }));

test("三隻起始靈獸、傳說靈獸與敵方型態均有立繪", () => {
  const names = Object.values(beasts).flatMap((beast) => beast.names);
  expect(names).toHaveLength(33);
  const allies = Object.keys(beasts).filter(isPlayerBeast);
  expect(allies.flatMap((id) => beasts[id].names)).toHaveLength(31);
  for (const name of names) expect(beastSprite(name), name).toBeDefined();
  expect(starters.map((id) => beastSprite(beasts[id].names[0])?.name)).toEqual([
    "爍芯",
    "溟珠",
    "青縷",
  ]);
});

test("選擇靈獸輸出三個立繪按鈕", () => {
  const dialog = {
    innerHTML: "",
    setAttribute() {},
    addEventListener() {},
    querySelectorAll: () => [],
  };
  vi.stubGlobal("document", { createElement: () => dialog });
  try {
    void chooseBeast({ append() {} } as unknown as HTMLElement);
    expect(dialog.innerHTML).not.toContain("battle-icon");
    expect(dialog.innerHTML.match(/<img /g)).toHaveLength(3);
    for (const id of starters) {
      expect(dialog.innerHTML).toContain(`value="${id}"`);
      expect(dialog.innerHTML).toContain(`alt="${beasts[id].names[0]}"`);
    }
  } finally {
    vi.unstubAllGlobals();
  }
});
