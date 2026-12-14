import { expect, test, type Locator, type Page } from "@playwright/test";
import { BossBattle } from "../../src/game/boss-battle";
import { saveBossBattle, withBoss } from "../../src/game/boss-flow";
import { chooseClub } from "../../src/game/clubs";
import { createSave } from "../../src/game/saves";
import { enterSchool } from "../../src/game/school";
import { bossFixture } from "../boss-fixtures";
import { bossDialog, loadPolishSave } from "./polish-fixtures";

const scene = (page: Page, name: string) =>
  page.locator(`.chenxi-script[data-scene="boss-${name}"][open]`);
const passAction = '[data-hunter-action="pass"]';
const testImage = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64",
);
const skip = (dialog: Locator) =>
  dialog.getByRole("button", { name: "跳過", exact: true }).click();

async function recordMusic(page: Page) {
  // Keep image decoding from delaying the audio-only assertions.
  await page.route(/\.(?:jpe?g|png|webp|svg)(?:\?|$)/, (route) =>
    route.request().resourceType() === "image"
      ? route.fulfill({ contentType: "image/gif", body: testImage })
      : route.continue(),
  );
  const started: string[] = [];
  await page.exposeFunction("recordMusicStart", (file: string) => {
    started.push(file);
  });
  await page.addInitScript(() => {
    const encoded = new WeakMap<ArrayBuffer, string>();
    const decoded = new WeakMap<AudioBuffer, string>();
    const arrayBuffer = Response.prototype.arrayBuffer;
    const decode = AudioContext.prototype.decodeAudioData;
    const start = AudioBufferSourceNode.prototype.start;
    Response.prototype.arrayBuffer = async function () {
      const data = await arrayBuffer.call(this);
      const track = this.url.match(
        /\/(?:audio\/bgm|assets)\/(bgm_[a-z0-9_]+)(?:-[\w-]+)?\.mp3$/,
      )?.[1];
      if (track) encoded.set(data, `${track}.mp3`);
      return data;
    };
    AudioContext.prototype.decodeAudioData = async function (...args) {
      const file = encoded.get(args[0]);
      const buffer = await decode.apply(this, args);
      if (file) decoded.set(buffer, file);
      return buffer;
    };
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      const file = this.buffer && decoded.get(this.buffer);
      if (
        file &&
        "recordMusicStart" in window &&
        typeof window.recordMusicStart === "function"
      )
        void window.recordMusicStart(file);
    };
  });
  return {
    expectTrack: (track: string) =>
      expect
        .poll(() => started.at(-1), { timeout: 10_000 })
        .toBe(`bgm_${track}.mp3`),
    started,
  };
}

async function debugAction(page: Page, action: string) {
  await page.locator("[aria-controls=hud-menu]:visible").first().click();
  await page.locator(`[data-chenxi-debug="${action}"]`).click();
}

async function attack(dialog: Locator) {
  await dialog.locator(passAction).click();
  const skill = dialog.locator('[data-hunter-action="skill"]');
  await (
    (await skill.isEnabled())
      ? skill
      : dialog.locator('[data-hunter-action="basic"]')
  ).click();
}

async function loadSlot(page: Page) {
  await page.getByRole("button", { name: "繼續遊戲", exact: true }).click();
  await page.locator("#use-0").click();
}

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test.describe(`晨曦市配樂 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });
    test.describe.configure({ timeout: 60_000 });

    test("除錯入口播放晨曦棋盤曲", async ({ page }) => {
      const music = await recordMusic(page);
      await page.goto("/?debug=chenxi", { waitUntil: "domcontentloaded" });
      await page.getByText("其他", { exact: true }).click();
      await page.getByRole("button", { name: "除錯：前往晨曦市" }).click();
      await music.expectTrack("board_chenxi");
      expect(music.started).not.toContain("bgm_board_university.mp3");
    });

    test("追獵者一階、變身、續戰與勝利播放對應曲目", async ({ page }) => {
      const music = await recordMusic(page);
      const save = bossFixture(30);
      save.chenxi.weaknesses = 3;
      await page.addInitScript(() => {
        localStorage.setItem(
          "virtual-life-web.battle",
          JSON.stringify({ timer: false }),
        );
      });
      await loadPolishSave(page, save, { waitUntil: "domcontentloaded" });
      await expect(page.locator("#roll")).toBeEnabled({ timeout: 15_000 });
      await music.expectTrack("board_chenxi");
      await debugAction(page, "boss-start");
      await expect(scene(page, "intro")).toBeVisible();
      await music.expectTrack("story");
      await skip(scene(page, "intro"));
      await expect(scene(page, "opening")).toBeVisible();
      await music.expectTrack("boss_1");
      await skip(scene(page, "opening"));

      const battle = bossDialog(page);
      await expect(battle).toHaveAttribute("data-enemy", "lieleng");
      await music.expectTrack("boss_1");
      const transform = scene(page, "transform");
      const phaseOnePass = battle
        .and(page.locator(':not([data-enemy="body"])'))
        .locator(passAction);
      for (
        let round = 0;
        round < 8 && !(await transform.isVisible());
        round++
      ) {
        await attack(battle);
        await expect(phaseOnePass.or(transform)).toBeVisible();
      }
      await expect(transform).toBeVisible();
      await music.expectTrack("boss_2");
      await skip(transform);
      await expect(battle).toHaveAttribute("data-enemy", "body");
      await expect(transform).toHaveCount(0);
      await expect(battle.locator(passAction)).toBeEnabled();

      await page.reload({ waitUntil: "domcontentloaded" });
      music.started.length = 0;
      await loadSlot(page);
      await expect(battle).toHaveAttribute("data-enemy", "body");
      await music.expectTrack("boss_2");
      expect(music.started).not.toContain("bgm_boss_1.mp3");

      const victory = scene(page, "victory");
      const phaseTwoPass = battle
        .filter({
          has: page.locator('.hunter-enemy-hp progress:not([value="0"])'),
        })
        .locator(passAction);
      for (let round = 0; round < 8 && !(await victory.isVisible()); round++) {
        await attack(battle);
        await expect(phaseTwoPass.or(victory)).toBeVisible();
      }
      await expect(victory).toBeVisible();
      await music.expectTrack("clear");
      expect(music.started).not.toContain("bgm_board_university.mp3");
    });

    test("戰敗對話播放失敗曲，關閉後恢復晨曦棋盤曲", async ({ page }) => {
      const music = await recordMusic(page);
      let save = withBoss(bossFixture(1, "zhiyuan"), {
        phase: "ready",
        attempts: 1,
      });
      const battle = new BossBattle(save);
      battle.state.hp.ours = 1;
      save = saveBossBattle(save, battle);
      await loadPolishSave(page, save, { waitUntil: "domcontentloaded" });

      const dialog = bossDialog(page);
      await expect(dialog).toBeVisible({ timeout: 15_000 });
      await music.expectTrack("boss_1");
      await attack(dialog);
      await expect(scene(page, "defeat")).toBeVisible();
      await music.expectTrack("fail");
      await skip(scene(page, "defeat"));
      await expect(page.locator("#roll")).toBeEnabled({ timeout: 15_000 });
      await music.expectTrack("board_chenxi");
      expect(music.started).not.toContain("bgm_board_university.mp3");
    });

    test("晨曦失敗與平凡人生播放失敗曲", async ({ page }) => {
      const music = await recordMusic(page);
      await loadPolishSave(
        page,
        { ...bossFixture(), turn: 59 },
        { waitUntil: "domcontentloaded" },
      );
      await expect(page.locator("#roll")).toBeEnabled({ timeout: 15_000 });
      await music.expectTrack("board_chenxi");
      await debugAction(page, "0");
      await expect(scene(page, "failure")).toBeVisible();
      await music.expectTrack("fail");
      await skip(scene(page, "failure"));
      await music.expectTrack("board_chenxi");
      await page
        .getByRole("button", { name: "接受平凡人生", exact: true })
        .click();
      await expect(scene(page, "ordinary")).toBeVisible();
      await music.expectTrack("fail");
      await skip(scene(page, "ordinary"));

      const result = page.getByRole("dialog", { name: "平凡人生" });
      await expect(result).toBeVisible();
      await page.reload({ waitUntil: "domcontentloaded" });
      music.started.length = 0;
      await loadSlot(page);
      await expect(result).toBeVisible();
      await music.expectTrack("fail");
    });

    test("大學棋盤播放原曲", async ({ page }) => {
      const music = await recordMusic(page);
      const player = chooseClub(
        createSave({
          name: "小晴",
          gender: "girl",
          birthday: { month: 5, day: 13 },
          bloodType: "A",
        }),
        "junior",
        "study",
      );
      const high = chooseClub(enterSchool(player, "high"), "high");
      const save = enterSchool(high, "university");
      await loadPolishSave(
        page,
        chooseClub(
          { ...save, stageIntroSeen: ["high", "university"] },
          "university",
        ),
      );
      await expect(page.locator("#roll")).toBeEnabled({ timeout: 15_000 });
      await music.expectTrack("board_university");
      expect(music.started).not.toContain("bgm_board_chenxi.mp3");
    });
  });
}
