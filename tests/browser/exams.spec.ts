import { expect, test, type Page } from "@playwright/test";
import { chooseClub } from "../../src/game/clubs";
import { createSave, type Save } from "../../src/game/saves";
import { schoolBoards } from "../../src/data/school-board";
import { questionsById, startAssessment } from "../../src/game/questions";

test.describe.configure({ timeout: 90_000 });

const slot = "virtual-life-web:v3:slot:0";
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

async function seed(page: Page, save: unknown) {
  await page.addInitScript(
    ([key, data]) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(data));
    },
    [slot, save] as const,
  );
  await page.goto("/", { waitUntil: "commit" });
  await load(page);
}

async function load(page: Page) {
  await page.getByRole("button", { name: "繼續遊戲" }).click();
  await page.locator("#use-0").click();
}

async function readSave(page: Page): Promise<Save> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), slot);
}

async function answer(page: Page, correct: boolean) {
  const prompt = await page.locator(".assessment-question").textContent();
  const question = [...questionsById.values()].find(
    (item) => item.prompt === prompt,
  )!;
  const options = page.locator(".assessment-option");
  for (const [index, option] of question.options.entries()) {
    if (option.correct === correct && (await options.nth(index).isEnabled())) {
      await options.nth(index).click();
      return;
    }
  }
  throw new Error("No enabled answer matched the fixture");
}

async function capture(page: Page, file: string) {
  if (process.env.EXAM_SCREENSHOTS) {
    await expect
      .poll(() =>
        page
          .locator(".assessment img, .assessment-result img")
          .evaluateAll((images) =>
            images.every(
              (image) => (image as HTMLImageElement).naturalWidth > 0,
            ),
          ),
      )
      .toBe(true);
    await page.screenshot({
      path: `${process.env.EXAM_SCREENSHOTS}/${file}.jpg`,
      type: "jpeg",
      quality: 88,
    });
  }
}

const high = chooseClub(
  {
    ...player,
    stage: "high",
    education: "junior",
    stageIntroSeen: ["high"],
  },
  "high",
  "study",
);

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test(`國中小考三題會存下獎勵與題目（${viewport.width}）`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      Math.random = () => 0.1;
    });
    await seed(page, { ...player, boardTile: 3, previousTile: 2 });
    await page.getByRole("button", { name: "擲骰" }).click();
    await page.getByRole("button", { name: /沿外圈/ }).click();
    await expect(
      page.getByRole("heading", { name: "小考", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".assessment-meta")).toContainText(
      "第 1 ／ 3 題",
    );
    await expect(
      page.getByRole("button", { name: "刪去一個錯誤選項" }),
    ).toHaveCount(0);
    expect(
      (await page.locator(".assessment-option").first().boundingBox())!.height,
    ).toBeGreaterThanOrEqual(44);
    await capture(page, `quiz-${viewport.width}`);
    for (let index = 0; index < 3; index++) await answer(page, true);
    await expect(page.getByRole("dialog")).toContainText(
      "答對 3／3 題・智力 ＋15・現金 ＋500 元",
    );
    await page.getByRole("button", { name: "確定" }).click();
    await expect(page.getByRole("status")).toContainText("已自動存檔");
    const save = await readSave(page);
    expect(save.exams).toEqual([{ id: "quiz", correct: 3 }]);
    expect(save.seenQuestionIds).toHaveLength(3);
    expect(save.stats.intellect).toBe(player.stats.intellect + 15);
    expect(save.cash).toBe(player.cash + 500);
  });

  test(`聯考可續答並保留放榜及科系選擇（${viewport.width}）`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      let seed = 42;
      Math.random = () =>
        (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    });
    const started: string[] = [];
    await page.exposeFunction("recordExamAudio", (name: string) =>
      started.push(name),
    );
    await page.addInitScript(() => {
      const encoded = new WeakMap<ArrayBuffer, string>();
      const decoded = new WeakMap<AudioBuffer, string>();
      const arrayBuffer = Response.prototype.arrayBuffer;
      const decode = AudioContext.prototype.decodeAudioData;
      const start = AudioBufferSourceNode.prototype.start;
      Response.prototype.arrayBuffer = async function () {
        const data = await arrayBuffer.call(this);
        if (/\/audio\//.test(this.url)) encoded.set(data, this.url);
        return data;
      };
      AudioContext.prototype.decodeAudioData = async function (...args) {
        const name = encoded.get(args[0]);
        const buffer = await decode.apply(this, args);
        if (name) decoded.set(buffer, name);
        return buffer;
      };
      AudioBufferSourceNode.prototype.start = function (...args) {
        start.apply(this, args);
        const url = this.buffer && decoded.get(this.buffer);
        if (
          url &&
          "recordExamAudio" in window &&
          typeof window.recordExamAudio === "function"
        )
          window.recordExamAudio(url.split("/").at(-1)!);
      };
    });
    const stats = { ...high.stats, intellect: 320, fitness: 0 };
    await seed(page, { ...high, turn: 25, stats });
    await page.getByRole("button", { name: "繼續前進" }).click();
    await expect(
      page.getByRole("heading", { name: "大學聯考", exact: true }),
    ).toBeVisible();
    await expect.poll(() => started).toContain("bgm_mg_memory.mp3");
    const original = (await readSave(page)).entranceAttempt!;
    expect(original.items).toHaveLength(20);
    expect(original.items.every(({ id }) => id.startsWith("entrance-"))).toBe(
      true,
    );
    await capture(page, `entrance-${viewport.width}`);
    await answer(page, true);
    await expect.poll(() => started).toContain("sfx_answer_right.mp3");
    await page.getByRole("button", { name: "刪去一個錯誤選項" }).click();
    await page.reload({ waitUntil: "commit" });
    await load(page);
    await expect(page.locator(".assessment-meta")).toHaveText(
      "數學 第 2／5 題",
    );
    await expect(page.getByRole("button", { name: /已排除/ })).toBeDisabled();
    expect(
      (await readSave(page)).entranceAttempt!.items.map(({ id }) => id),
    ).toEqual(original.items.map(({ id }) => id));
    const labels = ["數學", "自然", "社會", "語文"];
    for (let index = 1; index < 20; index++) {
      await expect(page.locator(".assessment-meta")).toHaveText(
        `${labels[Math.floor(index / 5)]} 第 ${(index % 5) + 1}／5 題`,
      );
      await answer(page, index < 8);
    }
    await expect.poll(() => started).toContain("sfx_answer_wrong.mp3");
    await expect(
      page.getByRole("heading", { name: "大學聯考放榜" }),
    ).toBeVisible();
    await expect(page.locator(".subject-scores li")).toHaveText([
      "數學 100 分",
      "自然 60 分",
      "社會 0 分",
      "語文 0 分",
    ]);
    await capture(page, `majors-${viewport.width}`);
    await page.reload({ waitUntil: "commit" });
    await load(page);
    await expect(page.locator("[data-major]")).toHaveCount(6);
    await expect(page.locator("[data-major=medicine]")).toBeDisabled();
    await page.getByRole("button", { name: /資訊工程系/ }).click();
    await expect(page.getByRole("heading", { name: "進入大學" })).toBeVisible();
    await page.getByRole("button", { name: "開始", exact: true }).click();
    await page.getByRole("button", { name: /保留研習社/ }).click();
    await expect(page.locator(".hud-turn dd")).toHaveText(
      "大一・第 1／20 回合",
    );
    await expect(page.locator(".hud-major")).toHaveText(
      "資訊工程系・重擲（本學年可用）",
    );
    expect((await readSave(page)).stageSnapshots.university?.major).toBe("cs");
    await capture(page, `university-hud-${viewport.width}`);
  });

  test(`沒有科系錄取時進入原本的落榜結局（${viewport.width}）`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      Math.random = () => 0.5;
    });
    await seed(page, {
      ...high,
      turn: 25,
      stats: { ...high.stats, fitness: 0 },
    });
    await page.getByRole("button", { name: "繼續前進" }).click();
    for (let index = 0; index < 20; index++) await answer(page, false);
    await expect(
      page.getByRole("heading", { name: "未錄取", exact: true }),
    ).toBeVisible();
    await expect(page.locator("[data-major]:disabled")).toHaveCount(6);
    await capture(page, `entrance-fail-${viewport.width}`);
    await page.getByRole("button", { name: "查看結局" }).click();
    await expect(page.getByRole("heading", { name: "聯考落榜" })).toBeVisible();
    expect(await readSave(page)).toMatchObject({
      stage: "earlyExit",
      ending: "universityExamFail",
      hiddenJobUnlock: true,
    });
  });
}

test("高中第 16 回讀完故事後直接繼續棋盤", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    Math.random = () => 0.1;
  });
  const tile = schoolBoards.high.tiles.findIndex(
    ({ kind }) => kind === "story",
  );
  await seed(page, {
    ...high,
    turn: 15,
    retrogradeTurns: 1,
    boardTile: tile - 1,
    previousTile: null,
    competitions: [
      { stage: "high", matchNumber: 1, event: "style", score: 300, rank: 1 },
    ],
  });
  await page.locator("#roll").click();
  const story = page
    .getByRole("dialog")
    .filter({ hasText: "主線故事・高中 1／6" });
  await expect(story).toBeVisible();
  await story.getByRole("button", { name: "繼續" }).click();
  await expect(page.locator("#roll")).toBeEnabled();
  await expect(page.locator(".hud-turn dd")).toHaveText("17 ／ 25");
  expect(await readSave(page)).toMatchObject({
    turn: 16,
    storyTilesUsed: [{ stage: "high", tile }],
    entranceAttempt: null,
  });
});

test("讀取舊國中落榜存檔會接到高中第 1 回", async ({ page }) => {
  const old = {
    ...player,
    stage: "earlyExit",
    ending: "juniorEarlyExit",
    turn: 15,
    education: "junior",
    examResultPending: true,
  };
  await seed(page, old);
  await expect(page.getByRole("heading", { name: "升上高中" })).toBeVisible();
  await page.getByRole("button", { name: "開始", exact: true }).click();
  await page.getByRole("button", { name: /研習社/ }).click();
  await expect(page.locator(".hud-turn")).toContainText("1 ／ 25");
  expect(await readSave(page)).toMatchObject({
    stage: "high",
    turn: 0,
    ending: null,
    examResultPending: false,
    entranceAttempt: null,
  });
});

test("舊聯考十題進度會重新開始分科聯考", async ({ page }) => {
  await page.addInitScript(() => {
    Math.random = () => 0.5;
  });
  const entranceAttempt = {
    ...startAssessment("contestTrivia", [], undefined, () => 0.5),
    kind: "universityEntrance" as const,
  };
  entranceAttempt.items[0].answer = 1;
  await seed(page, { ...high, turn: 25, entranceAttempt });
  await page.getByRole("button", { name: "繼續前進" }).click();
  await expect(page.locator(".assessment-meta")).toHaveText("數學 第 1／5 題");
  expect((await readSave(page)).entranceAttempt?.items).toHaveLength(20);
  expect(
    (await readSave(page)).entranceAttempt?.items.every(
      ({ answer }) => answer === null,
    ),
  ).toBe(true);
});
