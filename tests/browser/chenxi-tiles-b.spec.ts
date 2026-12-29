import { experiencedCity } from "./tutorial-fixtures";
import { expect, test, type Page } from "@playwright/test";
import {
  commuteRewards,
  commuteRush,
  chenxiLove,
  chenxiStory,
} from "../../src/data/chenxi-story";
import { currentPartner } from "../../src/data/love-partners";
import {
  createRun,
  step,
  tierOf,
  type Move,
} from "../../src/game/chenxi-commute";
import { story } from "../../src/game/main-story";
import { createSave, type Save } from "../../src/game/saves";

import { expectFatherClueCg } from "./father-clue-fixtures";
import { dismissQuestBoard } from "./polish-fixtures";

const key = "virtual-life-web:v3:slot:0";
const city = experiencedCity({
  ...createSave({
    name: "林小晴",
    gender: "girl",
    birthday: { month: 3, day: 14 },
    bloodType: "A",
  }),
  stage: "graduated",
  ending: "universityGraduate",
  education: "university",
  cash: 70000,
  stats: { morality: 600, fitness: 600, intellect: 600, charm: 600 },
});
const ready: Save = {
  ...city,
  chenxi: {
    ...city.chenxi,
    introSeen: true,
    beast: { id: "b1", species: "shuoxin", level: 1, xp: 0 },
  },
};
const partnerId = "chen_boyu";
const partner = currentPartner(partnerId)!;
const dating = {
  ...ready,
  partner: partnerId,
  dating: true,
  affection: chenxiLove.proposeAffection,
};
const script = (page: Page) => page.locator(".chenxi-script");
const skipScript = async (page: Page) => {
  await script(page).getByRole("button", { name: "跳過", exact: true }).click();
  await dismissQuestBoard(page);
};
const love = (page: Page) => page.locator(".love-dialog[open]");
const game = (page: Page) => page.locator(".chenxi-commute");
const confirm = (page: Page) =>
  page.getByRole("button", { name: "確定", exact: true }).click();

async function load(page: Page, save: Save) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(
    ({ key, save }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(save));
      Math.random = () => 0;
    },
    { key, save },
  );
  await page.goto("/?debug=chenxi");
  await page.getByRole("button", { name: "繼續遊戲" }).click();
  await page.locator("#use-0").click();
  await expect
    .poll(() => page.evaluate(() => "__chenxiJump" in window))
    .toBe(true);
}

async function saved(page: Page): Promise<Save> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);
}

async function jump(page: Page, tile: number) {
  await dismissQuestBoard(page);
  await expect(page.locator("#roll")).toBeEnabled();
  await page.evaluate((tile) => {
    const debug = window as unknown as {
      __chenxiJump(tile: number): Promise<void>;
    };
    void debug.__chenxiJump(tile);
  }, tile);
}

for (const [orientation, viewport] of [
  ["portrait", { width: 390, height: 844 }],
  ["landscape", { width: 1280, height: 720 }],
] as const) {
  test.describe(orientation, () => {
    test.use({ viewport });
    const capture = async (page: Page, name: string) => {
      await expect
        .poll(() =>
          page.evaluate(() =>
            Math.max(
              0,
              ...Array.from(
                document.querySelectorAll<HTMLElement>("dialog[open]"),
              ).map((dialog) => dialog.scrollWidth - dialog.clientWidth),
            ),
          ),
        )
        .toBe(0);
      if (process.env.CHENXI_B_SCREENSHOTS)
        await page.screenshot({
          path: `${process.env.CHENXI_B_SCREENSHOTS}/${name}-${orientation}.png`,
          animations: "disabled",
        });
    };

    test("三個夢，Esc 無法中斷，跳過仍記錄", async ({ page }) => {
      await load(page, ready);
      for (const [index, tile] of chenxiStory.tiles.entries()) {
        await jump(page, tile);
        await expect(script(page)).toHaveAttribute(
          "data-scene",
          `dream${index + 1}`,
        );
        if (index === 0) {
          await expect(script(page)).toContainText(
            "你做了一個很短的夢。又是那個雨夜。",
          );
          await page.keyboard.press("Escape");
          await expect(script(page)).toBeVisible();
        }
        await capture(page, ["01-dream1", "02-dream2", "03-dream3"][index]);
        if (index === 0) {
          await page.keyboard.press("Enter");
          await expect(script(page)).toContainText("你只有五歲");
          await page.keyboard.press("Space");
          await expect(script(page)).toContainText("要聽阿公的話。");
        }
        await skipScript(page);
        await expect
          .poll(async () => (await saved(page)).chenxi.story.dreamsSeen)
          .toBe(index + 1);
      }
      expect((await saved(page)).turn).toBe(0);
    });

    for (const hasKey of [true, false]) {
      test(`線索① ${hasKey ? "有鑰匙" : "沒有鑰匙"}`, async ({ page }) => {
        await load(page, {
          ...ready,
          turn: 14,
          chenxi: {
            ...ready.chenxi,
            story: {
              ...ready.chenxi.story,
              shadowIntroSeen: true,
              awakened: true,
            },
          },
          ending: hasKey ? "universityGraduate" : "universityExamFail",
          storyFragments: hasKey ? story.map(({ id }) => id) : [],
        });
        await jump(page, chenxiStory.tiles[0]);
        await expectFatherClueCg(
          script(page),
          "clue1",
          "female",
          orientation === "portrait",
        );
        for (let index = 0; index < (hasKey ? 6 : 7); index++)
          await script(page).locator(".chenxi-script-next").click();
        await expect(script(page)).toContainText(
          hasKey
            ? "鐵盒底下，有一把刻著數字的。"
            : "退休刑警老林把那個生鏽的鐵盒送到店裡。",
        );
        await expectFatherClueCg(
          script(page),
          "clue1",
          "female",
          orientation === "portrait",
        );
        await capture(page, hasKey ? "04-clue1-key" : "05-clue1-no-key");
        await skipScript(page);
        await expect(script(page)).toHaveAttribute("data-scene", "visit");
        if (hasKey) await capture(page, "06-visit");
        await skipScript(page);
        await expect.poll(async () => (await saved(page)).chenxi.clues).toBe(1);
        expect((await saved(page)).chenxi.story.boxBrought).toBe(!hasKey);
        if (!hasKey) return;
        for (const [index, tile] of chenxiStory.tiles.slice(1).entries()) {
          await jump(page, tile);
          await expectFatherClueCg(
            script(page),
            `clue${index + 2}`,
            "female",
            orientation === "portrait",
          );
          await capture(page, index === 0 ? "07-clue2" : "08-clue3");
          await skipScript(page);
        }
        await expect(
          page.locator(".chenxi-progress:visible").first(),
        ).toContainText("父親線索 3／3");
        await capture(page, "09-clues-hud");
      });
    }

    test("單身者從列表付費認識對象", async ({ page }) => {
      await load(page, { ...ready, chenxi: { ...ready.chenxi, clues: 1 } });
      await jump(page, chenxiLove.tiles[0]);
      await expect(love(page)).toContainText("晨曦市・約會格");
      await capture(page, "10-meet");
      await love(page)
        .getByRole("button", { name: new RegExp(partner.name) })
        .click();
      await expect(love(page)).toContainText("認識費");
      await confirm(page);
      await expect
        .poll(async () => (await saved(page)).cash)
        .toBe(ready.cash - partner.fee);
      expect((await saved(page)).partner).toBe(partner.id);
    });

    test("先不說後進入一般約會並答三題", async ({ page }) => {
      await load(page, { ...dating, chenxi: { ...dating.chenxi, clues: 1 } });
      await jump(page, chenxiLove.tiles[0]);
      await skipScript(page);
      await page.getByRole("button", { name: "先不說", exact: true }).click();
      await expect(script(page)).toContainText("最近比較忙，想多了。");
      await skipScript(page);
      await expect(love(page)).toContainText("交往中");
      await capture(page, "11-dating-menu");
      await love(page)
        .getByRole("button", { name: "約會", exact: true })
        .click();
      await expect(love(page)).toContainText("都會約會");
      await love(page).getByRole("button", { name: "開始聊天" }).click();
      await capture(page, "12-date-question");
      for (let index = 0; index < 3; index++) {
        await love(page).getByRole("button").first().click();
        await love(page)
          .getByRole("button", { name: /下一題|查看結果/ })
          .click();
      }
      await expect(love(page)).toContainText("約會結算");
      await confirm(page);
      await expect.poll(async () => (await saved(page)).completedDates).toBe(1);
      expect((await saved(page)).chenxi.story.familyChoice).toBe("silent");
      await jump(page, chenxiLove.tiles[1]);
      await expect(love(page)).toContainText("交往中");
      await love(page).getByRole("button", { name: "先不要" }).click();
    });

    test("求婚、婚禮、告知與婚後家庭事件", async ({ page }) => {
      await load(page, { ...dating, chenxi: { ...dating.chenxi, clues: 1 } });
      await jump(page, chenxiLove.tiles[0]);
      await skipScript(page);
      await expect(
        page.getByRole("button", { name: `告訴 ${partner.name}` }),
      ).toBeVisible();
      await capture(page, "17-family-choice");
      await page.getByRole("button", { name: `告訴 ${partner.name}` }).click();
      await expect(script(page)).toContainText("我爸在我五歲那年就失蹤了。");
      await skipScript(page);
      await love(page).getByRole("button", { name: /^求婚/ }).click();
      await capture(page, "13-propose-confirm");
      await love(page).getByRole("button", { name: "確認求婚" }).click();
      await expect(script(page)).toContainText("裙擺在地板上發出很輕的聲音。");
      await expect(
        script(page).locator("img:not(.chenxi-script-backdrop)"),
      ).toHaveAttribute("src", new RegExp(`cg_wedding_${partner.id}`));
      await capture(page, "14-wedding");
      await skipScript(page);
      await expect(love(page)).toContainText("結婚結算");
      await capture(page, "15-wedding-result");
      await confirm(page);
      await expect
        .poll(async () => (await saved(page)).spouse)
        .toBe(partner.id);
      expect(await saved(page)).toMatchObject({
        cash: dating.cash - chenxiLove.weddingFee,
        marriage: { turn: 0, partner: partner.id },
      });
      await jump(page, chenxiLove.tiles[1]);
      await expect(script(page)).toContainText(
        "今天有查出新的事嗎？沒有也沒關係，先吃飯。",
      );
      await skipScript(page);
      await expect(love(page)).toContainText(
        `魅力 ＋${chenxiLove.family.charm}`,
      );
      await capture(page, "16-family-event");
      await confirm(page);
      expect((await saved(page)).chenxi.story.familyChoice).toBe("told");
    });

    test("打卡衝刺跳過拿 B，一次結算", async ({ page }) => {
      await load(page, ready);
      await jump(page, commuteRush.tiles[0]);
      await expect(game(page)).toContainText("打卡衝刺");
      await capture(page, "18-commute-intro");
      await game(page).getByRole("button", { name: /跳過/ }).click();
      await expect(game(page)).toContainText("B 級");
      await expect(game(page)).toContainText("NT$3,000");
      await confirm(page);
      await expect
        .poll(async () => (await saved(page)).cash)
        .toBe(ready.cash + commuteRewards.B.cash);
    });

    for (const dodge of [false, true]) {
      test(`打卡衝刺完整遊玩並結算 ${dodge ? "S" : "C"}`, async ({ page }) => {
        test.setTimeout(90000);
        await load(page, ready);
        await jump(page, commuteRush.tiles[1]);
        await page.clock.install();
        await page.clock.pauseAt(new Date(Date.now() + 2000));
        await game(page)
          .getByRole("button", { name: "開始", exact: true })
          .click();
        if (dodge) {
          await dodgeCommute(page, () => capture(page, "19-commute-play"));
        } else {
          await page.keyboard.press("Escape");
          await expect(game(page)).toBeVisible();
          await page.clock.runFor(commuteRush.durationMs + 40);
        }
        await page.clock.runFor(2500);
        await expect(game(page)).toContainText(dodge ? "S 級" : "C 級");
        await capture(page, dodge ? "20-commute-s" : "21-commute-c");
        await confirm(page);
        await expect
          .poll(async () => (await saved(page)).cash)
          .toBe(ready.cash + commuteRewards[dodge ? "S" : "C"].cash);
      });
    }
  });
}

async function dodgeCommute(page: Page, capture: () => Promise<void>) {
  await page.keyboard.press("a");
  await page.clock.runFor(30);
  await expect(game(page).locator(".player")).toHaveCSS("left", /px/);
  let state = step(createRun(0), 30, -1);
  let pending = 0;
  while (state.elapsed < commuteRush.durationMs) {
    const safeFor = Array<number>(commuteRush.lanes).fill(Infinity);
    for (const { lane, position, type } of state.obstacles) {
      const timeToCross =
        (commuteRush.playerPosition - position) / commuteRush[type].speed;
      if (timeToCross >= -0.035)
        safeFor[lane] = Math.min(safeFor[lane], timeToCross);
    }
    let move: Move = 0;
    if (safeFor[state.lane] <= 0.16) {
      const left = safeFor[state.lane - 1] ?? -Infinity;
      const right = safeFor[state.lane + 1] ?? -Infinity;
      if (Math.max(left, right) > safeFor[state.lane]) {
        await page.clock.runFor(pending);
        pending = 0;
        move = right > left ? 1 : -1;
        await page.keyboard.press(move === 1 ? "ArrowRight" : "ArrowLeft");
      }
    }
    state = step(state, commuteRush.tickMs, move);
    pending += commuteRush.tickMs;
    if (state.elapsed === 2530) {
      await page.clock.runFor(pending);
      pending = 0;
      await capture();
    }
  }
  expect(tierOf(state.score)).toBe("S");
  await page.clock.runFor(pending + 40);
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 360, height: 780 },
  { width: 1280, height: 800 },
]) {
  const size = `${viewport.width}x${viewport.height}`;
  const orientation =
    viewport.width < viewport.height ? "portrait" : "landscape";

  test.describe(`墨環接入・打卡衝刺 ${size}`, () => {
    const capture = async (page: Page, scene: string) => {
      const directory = process.env.MOHUAN_PUNCH_SCREENSHOTS;
      if (directory) {
        await page.screenshot({
          path: `${directory}/commute-${scene}-${size}.jpg`,
          quality: 90,
          animations: "disabled",
        });
      }
    };

    async function open(page: Page, gender: Save["gender"]) {
      await page.setViewportSize(viewport);
      await load(page, { ...ready, gender });
      await jump(page, commuteRush.tiles[0]);
      await expect(game(page)).toBeVisible();
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now() + 1000));
    }
    const start = (page: Page) =>
      game(page).getByRole("button", { name: "開始", exact: true }).click();

    test("男主角、街景、兩種障礙、暈眩與公司門口後結算 C", async ({ page }) => {
      await open(page, "boy");
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await expect(game(page)).toHaveCSS(
        "background-image",
        new RegExp(`commute_street_${orientation}_p0`),
      );
      await capture(page, "intro");
      await start(page);
      // Keep the player in the middle lane. Seed zero puts the first hit there around 4.55 s.
      await page.clock.runFor(2510);
      const road = game(page).locator(".commute-road");
      const player = road.locator(".player");
      const street = road.locator(".commute-street");
      await expect(street).toHaveAttribute(
        "src",
        new RegExp(`commute_street_${orientation}_p1`),
      );
      await expect(player.locator("img")).toHaveAttribute(
        "src",
        /commute_boy_run_[ab]\.webp$/,
      );
      await expect(road.locator(".walker img").first()).toHaveAttribute(
        "src",
        /commute_ped_.*\.webp$/,
      );
      await expect(road.locator(".scooter img").first()).toHaveAttribute(
        "src",
        /commute_scooter_.*\.webp$/,
      );
      await expect(game(page).locator(".commute-meter")).toHaveText(
        /\d+ 秒 ・ \d+ 分/,
      );
      await expect(game(page).locator(".commute-meter")).toBeInViewport({
        ratio: 1,
      });
      for (const name of ["向左", "向右"]) {
        const button = game(page).getByRole("button", { name });
        await expect(button).toBeInViewport({ ratio: 1 });
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      expect(
        await game(page).evaluate((dialog) =>
          Math.max(
            dialog.scrollWidth - dialog.clientWidth,
            document.documentElement.scrollWidth - innerWidth,
          ),
        ),
      ).toBe(0);
      await capture(page, "run");
      await page.clock.runFor(900);
      await expect(road.locator(".commute-sparkle-plus").first()).toBeVisible();
      await page.clock.runFor(1200);
      await expect(player).toHaveAttribute("data-stunned", "true");
      await expect(player.locator("img")).toHaveAttribute(
        "src",
        /commute_boy_stun\.webp$/,
      );
      await expect(road.locator(".commute-stun-stars")).toBeVisible();
      await expect(road.locator(".commute-impact-flash")).toBeVisible();
      await capture(page, "stun");
      await page.clock.runFor(commuteRush.durationMs + 1600 - 4610);
      await expect(road.locator(".commute-gate")).toHaveAttribute(
        "src",
        new RegExp(`commute_gate_${orientation}\\.jpg$`),
      );
      await expect(road.locator(".commute-gate")).toHaveCSS("opacity", "1");
      await expect(road.locator(".commute-check-badge")).toBeVisible();
      await expect(road.locator(".commute-confetti")).toBeVisible();
      await capture(page, "gate");
      await page.clock.runFor(900);
      await expect(game(page)).toContainText("C 級");
      await capture(page, "c");
      await confirm(page);
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          cash: ready.cash + commuteRewards.C.cash,
          stats: { fitness: ready.stats.fitness + commuteRewards.C.fitness },
          chenxi: { hand: ready.chenxi.hand },
        });
    });

    test("女主角固定 p0，完整閃避後按鍵略過終點並結算 S", async ({ page }) => {
      await open(page, "girl");
      await start(page);
      await dodgeCommute(page, async () => {
        const road = game(page).locator(".commute-road");
        await expect(road.locator(".commute-street")).toHaveAttribute(
          "src",
          /_p0\.jpg$/,
        );
        await expect(road.locator(".player img")).toHaveAttribute(
          "src",
          /commute_girl_run_[ab]\.webp$/,
        );
        await capture(page, "run-girl");
      });
      await expect(game(page).locator(".commute-gate")).toBeVisible();
      await page.keyboard.press("x");
      await expect(game(page)).toContainText("S 級");
      await capture(page, "s");
      await confirm(page);
      await expect
        .poll(async () => {
          const save = await saved(page);
          return [save.cash, save.stats.fitness, save.chenxi.hand.length];
        })
        .toEqual([
          ready.cash + commuteRewards.S.cash,
          ready.stats.fitness + commuteRewards.S.fitness,
          ready.chenxi.hand.length + commuteRewards.S.card,
        ]);
    });

    test("街景和角色載入失敗時使用文字街道，說明跳過直接領 B", async ({
      page,
    }) => {
      await page.route(
        (url) =>
          url.pathname.includes("/commute-art/") &&
          !url.searchParams.has("import") &&
          /\.(jpg|webp)$/.test(url.pathname),
        (route) => route.abort(),
      );
      await open(page, "girl");
      await game(page).getByRole("button", { name: /跳過/ }).click();
      await expect(game(page)).toContainText("B 級");
      await expect(game(page).locator(".commute-gate")).toHaveCount(0);
      await confirm(page);
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          cash: ready.cash + commuteRewards.B.cash,
          stats: { fitness: ready.stats.fitness + commuteRewards.B.fitness },
          chenxi: { hand: ready.chenxi.hand },
        });

      await page.locator("[aria-controls=hud-menu]:visible").first().click();
      await page.locator('[data-chenxi-debug="minigame-commute"]').click();
      await start(page);
      await page.clock.runFor(2600);
      const road = game(page).locator(".commute-road");
      await expect(road).toHaveCSS(
        "background-image",
        /repeating-linear-gradient/,
      );
      await expect(road.locator(".commute-street")).toBeHidden();
      await expect(
        road.locator(".walker .commute-label").first(),
      ).toBeVisible();
      await expect(road.locator(".player .commute-label")).toHaveText("你");
      const from = await road
        .locator(".player")
        .evaluate((player) => player.style.left);
      await page.keyboard.press("a");
      await expect
        .poll(() =>
          road.locator(".player").evaluate((player) => player.style.left),
        )
        .not.toBe(from);
    });
  });
}
