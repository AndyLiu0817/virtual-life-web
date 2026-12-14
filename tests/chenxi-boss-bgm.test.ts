import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test, vi } from "vitest";
import { boardMusic } from "../src/board-music";
import { bindBoss } from "../src/chenxi-tiles/boss";
import { playScript } from "../src/chenxi-tiles/script-player";
import { bossScene, repeatDefeat } from "../src/data/boss-script";
import { bossTuning } from "../src/data/boss-tuning";
import { BossBattle } from "../src/game/boss-battle";
import { saveBossBattle, withBoss } from "../src/game/boss-flow";
import { bossFixture } from "./boss-fixtures";

vi.mock("../src/audio", () => ({ playEffect: vi.fn() }));
vi.mock("../src/boss-battle-view", () => ({
  bossArenaArt: () => "arena",
  playBossBattle: vi.fn(),
}));
vi.mock("../src/chenxi-tiles/script-player", () => ({
  playScript: vi.fn().mockResolvedValue(undefined),
}));

const files = import.meta.glob("../audio/bgm/*.mp3");

test.each([
  ["bgm_board_chenxi", "37051ac6c307c8e60140635c5bf03bdf"],
  ["bgm_boss_1", "4956a65a7bd9601f432b36160ac7699c"],
  ["bgm_boss_2", "196d49d00e595dc4fd9ce793ca3c1da4"],
  ["bgm_clear", "7c9dc59157299c218e941aea73db1e63"],
  ["bgm_fail", "f0bf4579c11dd8c2b8863609964e134c"],
])("%s 存在、MD5 相符且由 Vite 的 glob 收錄", (track, md5) => {
  const path = `audio/bgm/${track}.mp3`;
  expect(files).toHaveProperty([`../${path}`]);
  expect(
    createHash("md5")
      .update(readFileSync(resolve(path)))
      .digest("hex"),
  ).toBe(md5);
});

test.each([
  ["phase1", "bgm_boss_1"],
  ["phase2", "bgm_boss_2"],
  ["clear", "bgm_clear"],
  ["fail", "bgm_fail"],
] as const)("追獵者 %s 對應已收錄的 %s", (cue, track) => {
  expect(bossTuning.audio[cue]).toBe(track);
  expect(files).toHaveProperty([`../audio/bgm/${bossTuning.audio[cue]}.mp3`]);
});

test.each([
  ["junior", "board_junior"],
  ["high", "board_high"],
  ["university", "board_university"],
  ["chenxi", "board_chenxi"],
] as const)("%s 棋盤使用 %s", (stage, track) => {
  expect(boardMusic(stage)).toBe(track);
});

test.each([
  [1, bossScene("defeat", "defeat")],
  [2, repeatDefeat()],
] as const)("第 %i 次戰敗的收尾使用 bgm_fail", async (attempts, scene) => {
  vi.mocked(playScript).mockClear();
  let save = withBoss(bossFixture(), { phase: "ready", attempts });
  const battle = new BossBattle(save);
  battle.state.hp.ours = 0;
  save = saveBossBattle(save, battle);
  const app = {} as HTMLElement;
  const boss = bindBoss({
    app,
    getSave: () => save,
    commit: (next) => {
      save = next;
    },
    home: vi.fn(),
    place: vi.fn(),
    selectBeast: vi.fn(),
    prompt: vi.fn(),
  });

  await boss.atTurnStart();

  expect(save.chenxi.boss.phase).toBe("retreated");
  expect(playScript).toHaveBeenCalledExactlyOnceWith(
    app,
    scene,
    expect.any(Object),
    "bgm_fail",
  );
});
