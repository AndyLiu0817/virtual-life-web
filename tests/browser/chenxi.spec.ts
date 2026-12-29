import { experiencedCity } from "./tutorial-fixtures";
import { expect, test, type Page } from "@playwright/test";
import { confirmStarterCards, dismissQuestBoard } from "./polish-fixtures";
import manifest from "../../docs/battle-art/manifest.json" with { type: "json" };
import { cardIds } from "../../src/data/battle-cards";
import { createSave, type Save } from "../../src/game/saves";

const slot = "virtual-life-web:v3:slot:0";
const debugSlot = `${slot}:debug-chenxi`;
const player = createSave({
  name: "小晴",
  gender: "girl",
  birthday: { month: 5, day: 13 },
  bloodType: "A",
});
const city = experiencedCity({
  ...player,
  stage: "graduated",
  education: "university",
  ending: "universityGraduate",
  cash: 70000,
});
const prompt = (page: Page) => page.locator(".board-dialog:not(.chenxi-tree)");
const confirm = (page: Page) =>
  prompt(page).getByRole("button", { name: "確定", exact: true }).click();

const pickBeast = (page: Page) =>
  page.getByRole("button", { name: /^爍芯/ }).click();

const battleResult = (page: Page) => page.locator(".battle-result");
const finishBattle = (page: Page) =>
  battleResult(page).getByRole("button", { name: "確定" }).click();

async function menu(page: Page, option: string) {
  const trigger = page.locator("[aria-controls=hud-menu]:visible").first();
  await trigger.click();
  if (option === "平常戰")
    await page.evaluate(() => {
      const random = Math.random;
      const encounterRolls = [0.5];
      Math.random = () => encounterRolls.shift() ?? random();
    });
  await page.getByRole("button", { name: option, exact: true }).click();
}

async function saved(page: Page, key = slot): Promise<Save> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);
}
async function load(page: Page, save: Save, debug = "", random = 0) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(
    ({ key, save, random }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(save));
      Math.random = () => random;
    },
    { key: slot, save, random },
  );
  await page.goto(debug ? `/?debug=${debug}` : "/");
  await page.getByRole("button", { name: "繼續遊戲" }).click();
  await page.locator("#use-0").click();
}

for (const [direction, viewport] of [
  ["landscape", { width: 1280, height: 800 }],
  ["portrait", { width: 390, height: 844 }],
] as const) {
  test.describe(`晨曦市 ${direction}`, () => {
    test.use({ viewport });

    test("全圖、跟隨鏡頭、職業、購地、加蓋、捷運、提醒與安全樁格", async ({
      page,
    }) => {
      test.setTimeout(90000);
      const capture = async (scene: string, walking = false) => {
        const path = process.env.CHENXI_SCREENSHOTS;
        if (path)
          await page.screenshot({
            path: `${path}/${scene}-${direction}.jpg`,
            type: "jpeg",
            quality: 87,
            animations: walking ? "allow" : "disabled",
          });
      };
      await page.addInitScript(() => {
        Math.random = () => 0;
      });
      await page.goto("/?debug=chenxi");
      await page.getByText("其他", { exact: true }).click();
      await page.getByRole("button", { name: "除錯：前往晨曦市" }).click();
      await confirmStarterCards(page);
      await expect(prompt(page)).toContainText(
        "大學的日子告一段落，你提著行李走進晨曦市。",
      );
      await confirm(page);
      await expect(
        page.getByRole("dialog", { name: "選擇你的靈獸" }),
      ).toHaveCount(0);
      const world = page.locator(".board-world");
      const zoom = () =>
        world.evaluate((world) =>
          Number(getComputedStyle(world).getPropertyValue("--board-zoom")),
        );
      await expect.poll(zoom).toBe(direction === "portrait" ? 2.3 : 1);
      if (direction === "portrait") await menu(page, "看全圖");
      await expect.poll(zoom).toBe(1);
      await expect(page.locator(".board-tile")).toHaveCount(56);
      await expect(page.locator(".board-world picture img")).toHaveJSProperty(
        "complete",
        true,
      );
      await capture("03-full-map");

      // Record the peak on the page so a fast walk cannot finish between polls.
      await world.evaluate((node) => {
        const record = () => {
          const value = Number(node.style.getPropertyValue("--board-zoom"));
          node.dataset.peakWalkZoom = String(
            Math.max(value, Number(node.dataset.peakWalkZoom ?? 0)),
          );
        };
        new MutationObserver(record).observe(node, {
          attributes: true,
          attributeFilter: ["style"],
        });
      });
      await page.locator("#roll").click();
      await expect
        .poll(async () =>
          Number(await world.getAttribute("data-peak-walk-zoom")),
        )
        .toBeGreaterThan(2.13);
      await capture("04-follow-walk", true);
      await page
        .getByRole("dialog", { name: "職業與轉職", exact: true })
        .getByRole("button", { name: "知道了", exact: true })
        .click();
      await expect(prompt(page)).toContainText("實習生・薪水 6,000 元");
      await capture("05-salary");
      await page.getByRole("button", { name: "轉職", exact: true }).click();
      await page.getByRole("button", { name: "保全", exact: true }).click();
      await page.locator("[data-confirm]").click();
      await confirm(page);
      await expect(page.locator(".hud-stage")).toHaveText("保全員");
      await expect
        .poll(async () => (await saved(page, debugSlot)).cash)
        .toBe(206000);
      expect(await saved(page)).toBeNull();

      await menu(page, "轉職樹");
      const tree = page.getByRole("dialog", { name: "晨曦市轉職樹" });
      await expect(tree.locator("li")).toHaveCount(43);
      await expect(
        tree.getByText("道德、體能各 250", { exact: true }),
      ).toHaveCount(1);
      await expect(tree.getByText("之後開放", { exact: true })).toHaveCount(9);
      await capture("06-job-tree");
      await tree.getByRole("button", { name: "關閉" }).click();

      await menu(page, "跳到無主街區");
      await page
        .getByRole("dialog", { name: "街區", exact: true })
        .getByRole("button", { name: "知道了", exact: true })
        .click();
      await expect(prompt(page)).toContainText("晨光西町一");
      await capture("07-buy-district");
      await page.getByRole("button", { name: "買下", exact: true }).click();
      const district = page.locator('.board-tile[data-tile="1"]');
      await expect(district.locator(".paver-top")).toHaveAttribute(
        "href",
        /mine-lv1/,
      );
      await confirm(page);
      const station = page.getByRole("dialog", {
        name: "派駐靈獸・晨光西町一",
        exact: true,
      });
      await page
        .getByRole("dialog", { name: "派駐靈獸", exact: true })
        .getByRole("button", { name: "知道了" })
        .click();
      await station.getByRole("button", { name: "不換" }).click();
      await menu(page, "跳到自己的街區");
      await station.getByRole("button", { name: "不換" }).click();
      await expect(prompt(page)).toContainText("加蓋需要 20,000 元");
      await capture("08-upgrade-district");
      await page.getByRole("button", { name: "加蓋", exact: true }).click();
      await expect(district.locator(".paver-top")).toHaveAttribute(
        "href",
        /mine-lv2/,
      );
      await confirm(page);
      await expect
        .poll(
          async () => (await saved(page, debugSlot)).chenxi.districts[1]?.level,
        )
        .toBe(2);

      await menu(page, "跳到捷運");
      await expect(prompt(page)).toContainText("要搭捷運前往天星站嗎？");
      await capture("09-metro");
      await page.getByRole("button", { name: "前往", exact: true }).click();
      await expect
        .poll(async () => (await saved(page, debugSlot)).boardTile)
        .toBe(37);
      await expect(prompt(page)).toBeHidden();

      const before = await saved(page, debugSlot);
      await menu(page, "跳到主線故事格");
      await expect(page.locator(".chenxi-script")).toContainText(
        "你做了一個很短的夢。又是那個雨夜。",
      );
      await capture("11-story-dream1");
      await page.getByRole("button", { name: "跳過", exact: true }).click();
      await dismissQuestBoard(page);
      await expect
        .poll(async () => (await saved(page, debugSlot)).turn)
        .toBe(before.turn + 1);
      expect(await saved(page, debugSlot)).toMatchObject({
        stats: before.stats,
        cash: before.cash,
        chenxi: {
          ...before.chenxi,
          story: {
            ...before.chenxi.story,
            dreamsSeen: before.chenxi.story.dreamsSeen + 1,
          },
        },
        cards: before.cards,
        storyFragments: before.storyFragments,
      });

      await menu(page, "下一回提醒剩 10 回");
      await expect(prompt(page)).toContainText("剩下 10 回");
      await expect(prompt(page)).toContainText(
        "職級還差 1、街區還差 2、父親線索還差 3、總資產已達成、委託還差 1",
      );
      await capture("10-ten-turn-warning");
      await confirm(page);
      await menu(page, "下一回提醒剩 5 回");
      await expect(prompt(page)).toContainText("剩下 5 回");
      await confirm(page);
      await menu(page, "下一回結束第 60 回");
      const failure = page.locator('.chenxi-script[data-scene="boss-failure"]');
      await expect(failure).toContainText("第 60 個回合就這樣過完了");
      await failure.getByRole("button", { name: "跳過", exact: true }).click();
      await expect(prompt(page)).toContainText("接受平凡人生");
      await expect(page.locator("#roll")).toBeDisabled();
      await expect
        .poll(() => saved(page, debugSlot))
        .toMatchObject({
          turn: 60,
          chenxiStart: { turn: 0, boardTile: 0 },
        });
    });
  });
}

const readyCity: Save = {
  ...city,
  chenxi: {
    ...city.chenxi,
    introSeen: true,
    beast: { id: "b1", species: "shuoxin", level: 1, xp: 0 },
  },
};

for (const [direction, viewport] of [
  ["landscape", { width: 1280, height: 720 }],
  ["portrait", { width: 390, height: 844 }],
] as const) {
  test.describe(`晨曦市 v3 ${direction}`, () => {
    test.use({ viewport, hasTouch: direction === "portrait" });

    for (const debug of ["", "road"]) {
      test(`定稿地圖 ${debug || "一般"}`, async ({ page }, info) => {
        await load(page, readyCity, debug);
        if (direction === "portrait") await menu(page, "看全圖");
        await expect(page.locator(".board-tile")).toHaveCount(56);
        const map = page.locator(".board-world picture img");
        await expect
          .poll(() => map.evaluate((img: HTMLImageElement) => img.currentSrc))
          .toMatch(
            new RegExp(
              `map_chenxi_${debug ? "" : "noroad_"}${direction}_final`,
            ),
          );
        await expect(map).toHaveJSProperty("complete", true);
        if (debug) {
          await expect(page.locator(".paver-clearance")).toHaveCount(56);
          await expect(
            page.locator('[data-overlap="true"], [data-on-road="false"]'),
          ).toHaveCount(0);
          const path = await page.locator(".road-centerline").getAttribute("d");
          expect(path?.match(/M /g)).toHaveLength(2);
        }
        const name = `${debug || "map"}-${direction}.png`;
        await info.attach(name, {
          body: await page.screenshot({ path: info.outputPath(name) }),
          contentType: "image/png",
        });
      });
    }

    for (const [route, destination, notice] of [
      ["主環", 15, "晨曦道具店"],
      ["捷徑", 50, "網紅來朝聖"],
    ] as const) {
      test(`經過第 13 格選${route}，只觸發落地格`, async ({ page }, info) => {
        // Dice 2 + 2 from 11: one step to the fork, then three on the chosen route.
        await load(page, { ...readyCity, boardTile: 11 }, "", 0.31);
        await page.locator("#roll").click();
        const choices = page.locator(".board-routes");
        const main = choices.getByRole("button", { name: /^主環/ });
        await expect(main).toBeFocused();
        await expect(choices.getByRole("button")).toHaveCount(2);
        await expect(choices).toContainText("還有 3 步");
        await expect(page.locator("#roll")).toBeDisabled();
        await expect(prompt(page)).toBeHidden();
        for (const button of await choices.getByRole("button").all()) {
          const box = (await button.boundingBox())!;
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.height).toBeGreaterThanOrEqual(44);
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.y).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
          expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
          await button.click({ trial: true });
        }
        {
          const [outer, shortcut] = await Promise.all(
            (await choices.locator(".chenxi-route-caption").all()).map(
              (caption) => caption.boundingBox(),
            ),
          );
          const pawn = await page
            .locator(".board-pawn image[visibility=visible]")
            .boundingBox();
          const overlaps = (
            a: NonNullable<typeof outer>,
            b: NonNullable<typeof outer>,
          ) =>
            a.x < b.x + b.width &&
            b.x < a.x + a.width &&
            a.y < b.y + b.height &&
            b.y < a.y + a.height;
          if (direction === "landscape") {
            const buttons = await choices.getByRole("button").all();
            expect(
              overlaps(
                (await buttons[0].boundingBox())!,
                (await buttons[1].boundingBox())!,
              ),
            ).toBe(false);
          }
          expect(overlaps(outer!, shortcut!)).toBe(false);
          expect(overlaps(outer!, pawn!)).toBe(false);
          expect(overlaps(shortcut!, pawn!)).toBe(false);
        }
        if (route === "捷徑" && process.env.BATTLE_SCREENSHOTS)
          await page.screenshot({
            path: `${process.env.BATTLE_SCREENSHOTS}/fork-${direction}.png`,
          });
        if (route === "捷徑")
          await info.attach(`fork-${direction}.png`, {
            body: await page.screenshot({
              path: info.outputPath(`fork-${direction}.png`),
            }),
            contentType: "image/png",
          });
        const choice = choices.getByRole("button", {
          name: new RegExp(`^${route}`),
        });
        if (route === "捷徑")
          await page.evaluate(() => {
            Math.random = () => 0.39;
          });
        if (direction === "portrait") await choice.tap();
        else await choice.click();
        const landing =
          destination === 15
            ? page.getByRole("dialog", { name: "晨曦道具店" })
            : page.locator(".event-dialog:not(.activity-dialog)");
        await expect(landing).toContainText(notice);
        await landing
          .getByRole("button", {
            name: destination === 15 ? "離開" : "確定",
            exact: true,
          })
          .click();
        await expect
          .poll(async () => (await saved(page)).boardTile)
          .toBe(destination);
        expect((await saved(page)).cash).toBe(city.cash);
      });
    }
  });
}

test("剛好停在第 13 格發薪，下回合擲骰後才選路", async ({ page }) => {
  await load(page, { ...readyCity, boardTile: 10 });
  const routes = page.locator(".board-routes");
  await page.locator("#roll").click();
  await expect(prompt(page)).toContainText("實習生・薪水 6,000 元");
  await expect(routes).toBeHidden();
  await page.getByRole("button", { name: "不轉職、看升遷" }).click();
  await confirm(page);
  await expect.poll(async () => (await saved(page)).turn).toBe(1);
  expect((await saved(page)).cash).toBe(city.cash + 6000);
  await expect(routes).toBeHidden();
  await page.locator("#roll").click();
  const main = routes.getByRole("button", { name: /^主環/ });
  const shortcut = routes.getByRole("button", { name: /^捷徑/ });
  await expect(main).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(shortcut).toBeFocused();
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: "自動戰鬥" }).click();
  await finishBattle(page);
  await expect.poll(async () => (await saved(page)).boardTile).toBe(49);
});

test("迷途使減一步並在岔口隨機選路", async ({ page }) => {
  await load(
    page,
    {
      ...readyCity,
      boardTile: 12,
      deity: { id: "lost-envoy", remainingTurns: 1 },
    },
    "",
    0.5,
  );
  await page.locator("#roll").click();
  await page.getByRole("button", { name: "自動戰鬥" }).click();
  await expect(page.locator(".board-routes")).toBeHidden();
  await finishBattle(page);
  await page
    .getByRole("dialog", { name: "收服靈獸" })
    .getByRole("button", { name: "放過牠" })
    .click();
  await expect.poll(async () => (await saved(page)).turn).toBe(1);
  expect((await saved(page)).boardTile).toBe(54);
  expect((await saved(page)).deity).toBeNull();
});

test("捷徑存檔重開後繼續往匯合格", async ({ page }) => {
  await load(page, { ...readyCity, boardTile: 54, previousTile: 53 });
  await page.locator("#roll").click();
  const commute = page.locator(".chenxi-commute");
  await expect(commute).toContainText("打卡衝刺");
  await expect(page.locator(".board-routes")).toBeHidden();
  await commute.getByRole("button", { name: /跳過/ }).click();
  await expect(commute).toContainText("NT$3,000");
  await commute.getByRole("button", { name: "確定" }).click();
  await expect.poll(async () => (await saved(page)).boardTile).toBe(45);
  expect((await saved(page)).previousTile).toBe(55);
});

test("落榜讀檔保留高中學歷、同格重載並標記職業鎖定", async ({ page }) => {
  await load(page, {
    ...city,
    education: "high",
    ending: "universityExamFail",
    boardTile: 37,
  });
  await confirm(page);
  await expect
    .poll(async () => (await saved(page)).chenxi.introSeen)
    .toBe(true);
  await expect(page.getByRole("dialog", { name: "選擇你的靈獸" })).toHaveCount(
    0,
  );
  await page.reload();
  await page.getByRole("button", { name: "繼續遊戲" }).click();
  await page.locator("#use-0").click();
  await expect(page.getByRole("heading", { name: "晨曦市棋盤" })).toBeVisible();
  await expect(
    page.getByRole("dialog", {
      name: "大學的日子告一段落，你提著行李走進晨曦市。",
      exact: true,
    }),
  ).toHaveCount(0);
  expect(await saved(page)).toMatchObject({
    education: "high",
    boardTile: 37,
    chenxi: { introSeen: true },
  });
  await expect(
    page.locator("[aria-controls=hud-menu]:visible").first(),
  ).toBeEnabled();
  await menu(page, "轉職樹");
  await expect(
    page.getByText("聯考未錄取，此為知識型職業", { exact: true }),
  ).toHaveCount(18);
});

test("空服員轉乘後多走 2 格，職業格照常發薪", async ({ page }) => {
  await load(page, {
    ...city,
    boardTile: 7,
    chenxi: { ...readyCity.chenxi, job: "空服員" },
  });
  await page.locator("#roll").click();
  await expect(prompt(page)).toContainText("西町站");
  await page.getByRole("button", { name: "前往", exact: true }).click();
  await page.getByRole("button", { name: "走 2 格", exact: true }).click();
  await expect(prompt(page)).toContainText("空服員・薪水 18,000 元");
  await page.getByRole("button", { name: "不轉職、看升遷" }).click();
  await confirm(page);
  await expect.poll(async () => (await saved(page)).turn).toBe(1);
  expect(await saved(page)).toMatchObject({
    cash: 88000,
    turn: 1,
    chenxi: { jobLevel: 2 },
  });
});

for (const debug of ["path", "road"]) {
  test(`除錯 ${debug} 顯示道路向量並選擇對應底圖`, async ({ page }) => {
    await load(page, readyCity, debug);
    await expect(page.locator(".road-centerline")).toHaveCount(1, {
      timeout: 20_000,
    });
    await expect(page.locator(".board-world picture img")).toHaveAttribute(
      "src",
      new RegExp(
        debug === "road"
          ? "map_chenxi_landscape_final"
          : "map_chenxi_noroad_landscape_final",
      ),
    );
  });
}

test("舊版聯考落榜存檔從結局進入晨曦市（橫向）", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await load(page, {
    ...player,
    stage: "earlyExit",
    education: "high",
    ending: "universityExamFail",
    hiddenJobUnlock: true,
  });
  await expect(page.getByRole("heading", { name: "聯考落榜" })).toBeVisible();
  const path = process.env.CHENXI_SCREENSHOTS;
  if (path)
    await page.screenshot({
      path: `${path}/02-exam-fail-entry-landscape.jpg`,
      type: "jpeg",
      quality: 87,
    });
  await page.getByRole("button", { name: "前往晨曦市" }).click();
  await confirmStarterCards(page);
  await confirm(page);
  await expect(page.getByRole("dialog", { name: "選擇你的靈獸" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("heading", { name: "晨曦市棋盤" })).toBeVisible();
  await expect
    .poll(async () => (await saved(page)).chenxi.introSeen)
    .toBe(true);
  expect(await saved(page)).toMatchObject({
    education: "high",
    ending: "universityExamFail",
    stage: "chenxi",
  });
});

type Box = { x: number; y: number; width: number; height: number };
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

async function checkControls(
  page: Page,
  viewport: { width: number; height: number },
) {
  const battle = page.locator(".battle-session");
  const hp = await Promise.all(
    (await battle.locator(".battle-hp").all()).map((bar) => bar.boundingBox()),
  );
  const actions = await battle.locator(".battle-actions").boundingBox();
  const stage = battle.locator(".battle-stage");
  await expect(stage).toBeVisible();
  await expect(stage).toHaveCSS(
    "background-image",
    new RegExp(
      viewport.width < viewport.height
        ? "arena_city_portrait"
        : "arena_city_landscape",
    ),
  );
  const stageBox = (await stage.boundingBox())!;
  const timer = (await battle.locator(".battle-timer").boundingBox())!;
  expect(timer.y).toBeGreaterThanOrEqual(viewport.width < 500 ? 28 : 16);
  const left = hp[0]!;
  const right = hp[1]!;
  expect(timer.x - 4 - (left.x + left.width)).toBeGreaterThanOrEqual(16);
  expect(right.x - (timer.x + timer.width + 4)).toBeGreaterThanOrEqual(16);
  expect(timer.y + timer.height).toBeLessThan(left.y);
  await expect(battle.locator(".battle-timer")).toHaveCSS(
    "background-color",
    "rgba(0, 0, 0, 0)",
  );
  await expect(battle.getByRole("progressbar")).toHaveCount(2);
  const actors = await Promise.all(
    (await battle.locator(".battle-actor").all()).map((actor) =>
      actor.boundingBox(),
    ),
  );
  const [enemy, , hero] = actors.map((box) => box!);
  const center = (box: Box) => box.x + box.width / 2;
  expect(center(enemy)).toBeLessThan(center(hero));
  const portrait = viewport.width < 500;
  if (portrait)
    expect(enemy.y + enemy.height).toBeCloseTo(hero.y + hero.height, 0);
  else expect(enemy.y + enemy.height).toBeLessThan(hero.y + hero.height);
  expect((center(hero) - stageBox.x) / stageBox.width).toBeCloseTo(
    portrait ? 0.75 : 0.61,
    2,
  );
  expect((hero.y + hero.height - stageBox.y) / stageBox.height).toBeCloseTo(
    portrait ? 0.36 : 0.7,
    2,
  );
  if (portrait) {
    const img = (await battle.locator(".battle-hero-stand").boundingBox())!;
    const face = {
      x: img.x + img.width * 0.32,
      y: img.y + img.height * 0.026,
      width: img.width * 0.36,
      height: img.height * 0.23,
    };
    const [, ally] = actors;
    const hud = (await battle.locator(".battle-hud").boundingBox())!;
    const hand = (await battle.locator(".battle-hand").boundingBox())!;
    const regions = [enemy, ally!, face, hud, hand];
    for (const [i, region] of regions.entries()) {
      for (const other of regions.slice(i + 1))
        expect(overlaps(region, other)).toBe(false);
    }
  }
  const heroAlphaHeight = await battle
    .locator(".battle-hero-stand")
    .evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      let first = canvas.height;
      let last = -1;
      for (let i = 3; i < data.length; i += 4) {
        if (!data[i]) continue;
        const y = Math.floor(i / 4 / canvas.width);
        first = Math.min(first, y);
        last = Math.max(last, y);
      }
      return (
        (img.getBoundingClientRect().height * (last - first + 1)) /
        canvas.height
      );
    });
  const opponent = battle.locator(".battle-opponent");
  const name = await opponent.getAttribute("data-sprite");
  expect(name).toBeTruthy();
  await expect(opponent.locator("small")).toHaveText(name!);
  await expect(battle.locator(".battle-enemy h2")).toHaveText(name!);
  await expect(battle.locator(".battle-dummy")).toHaveCount(0);
  await expect(battle).not.toContainText("暫代");
  const holders: Record<string, string> = {
    裂稜: "黑幫手下甲",
    障幕: "黑幫手下乙",
  };
  const owner = await battle.locator(".battle-owner").allTextContents();
  if (name === "閃稜" && owner.length) expect(owner).toEqual(["黑幫手下丙"]);
  else expect(owner).toEqual(holders[name!] ? [holders[name!]] : []);
  for (const sprite of await battle.locator("[data-sprite]").all()) {
    const name = await sprite.getAttribute("data-sprite");
    const asset = manifest.beasts.find((entry) => entry.name === name)!;
    const img = sprite.locator(".battle-sprite-crop img");
    await expect
      .poll(() => img.evaluate((node: HTMLImageElement) => node.naturalWidth))
      .toBe(asset.pixelSize[0]);
    const box = (await sprite.boundingBox())!;
    let expectedHeight = heroAlphaHeight * asset.heightScale;
    if (portrait) {
      const [left, , right] = asset.alphaBBox;
      const aspect = (right - left) / asset.alphaHeight;
      expectedHeight = Math.min(
        expectedHeight,
        stageBox.height * 0.15,
        (stageBox.width * 0.42) / aspect,
      );
    }
    expect(Math.abs(box.height - expectedHeight)).toBeLessThanOrEqual(2);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    for (const bar of hp) expect(overlaps(box, bar!)).toBe(false);
  }
  for (const control of await battle.getByRole("button").all()) {
    const box = (await control.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
    for (const region of [...hp, ...actors])
      expect(overlaps(box, region!)).toBe(false);
    if ((await control.getAttribute("data-battle-action"))?.startsWith("card-"))
      expect(overlaps(box, actions!)).toBe(false);
    if (await control.isEnabled()) await control.click({ trial: true });
  }
  const regions = await battle
    .locator(".battle-hand, .battle-actions, .battle-timer, .battle-hp")
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().toJSON() as Box),
    );
  for (const [index, box] of regions.entries()) {
    for (const other of regions.slice(index + 1))
      expect(overlaps(box, other)).toBe(false);
  }
  const speed = battle.getByRole("button", { name: "戰鬥速度", exact: true });
  const skip = battle.getByRole("button", { name: "跳過動畫", exact: true });
  await expect(speed).toBeVisible();
  await expect(skip).toBeVisible();
  expect(
    overlaps((await speed.boundingBox())!, (await skip.boundingBox())!),
  ).toBe(false);

  const combo = (await battle.locator(".battle-combo").boundingBox())!;
  for (const control of await battle.locator(".battle-actions button").all())
    expect(overlaps(combo, (await control.boundingBox())!)).toBe(false);
  expect(
    await battle.evaluate(
      (node) =>
        node.scrollHeight === node.clientHeight &&
        node.scrollWidth === node.clientWidth,
    ),
  ).toBe(true);
}

async function checkArenaCue(page: Page, selector: string) {
  const cue = (await page.locator(selector).boundingBox())!;
  const arena = (await page.locator(".battle-arena").boundingBox())!;
  expect(cue.x).toBeGreaterThanOrEqual(arena.x);
  expect(cue.y).toBeGreaterThanOrEqual(arena.y);
  expect(cue.y + cue.height).toBeLessThanOrEqual(arena.y + arena.height);
  for (const region of await page
    .locator(".battle-hp, .battle-actions, .battle-hand, .battle-actor")
    .all())
    expect(overlaps(cue, (await region.boundingBox())!)).toBe(false);
}

async function checkResult(page: Page, viewportHeight: number) {
  const result = battleResult(page);
  const button = result.getByRole("button", { name: "確定" });
  await expect(button).toBeInViewport({ ratio: 1 });
  const box = (await button.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.y + box.height).toBeLessThanOrEqual(viewportHeight);
  await expect(page.locator(".battle-session")).toBeVisible();
  await expect(page.locator("#roll")).toBeDisabled();
  for (const row of await result.locator("dl > div").all())
    await expect(row).toBeInViewport({ ratio: 1 });
}

for (const [direction, viewport] of [
  ["landscape", { width: 1280, height: 720 }],
  ["portrait", { width: 390, height: 844 }],
  ["portrait-360", { width: 360, height: 780 }],
  ["landscape-800", { width: 1280, height: 800 }],
] as const) {
  test.describe(`戰鬥 A 步 ${direction}`, () => {
    test.use({ viewport });

    const capture = async (page: Page, scene: string) => {
      if (process.env.BATTLE_SCREENSHOTS)
        await page.screenshot({
          path: `${process.env.BATTLE_SCREENSHOTS}/${scene}-${direction}.png`,
        });
    };

    test("已覺醒但沒有主力的舊存檔先選主力，抽卡、出牌連鎖、必殺與勝利即時存檔", async ({
      page,
    }) => {
      test.setTimeout(120_000);
      const { beast: _beast, ...legacy } = readyCity.chenxi;
      await load(
        page,
        {
          ...readyCity,
          turn: 15,
          stats: { ...city.stats, fitness: 250 },
          chenxi: {
            ...legacy,
            hand: ["wall", "power", "berserk", "berserk", "dodge", "rockskin"],
            story: { ...legacy.story, shadowIntroSeen: true, awakened: true },
          } as Save["chenxi"],
        },
        "chenxi",
      );
      await expect(
        page.getByRole("dialog", { name: "選擇你的靈獸" }),
      ).toBeVisible();
      await expect(page.locator("#roll")).toBeDisabled();
      await pickBeast(page);
      await expect
        .poll(async () => (await saved(page)).chenxi.beast)
        .toEqual({ id: "b1", species: "shuoxin", level: 1, xp: 0 });
      await page.reload();
      await page.getByRole("button", { name: "繼續遊戲" }).click();
      await page.locator("#use-0").click();
      await expect(
        page.getByRole("dialog", { name: "選擇你的靈獸" }),
      ).toHaveCount(0);
      await menu(page, "抽卡");
      await expect(
        page.getByRole("dialog", { name: "抽到戰鬥卡" }),
      ).toContainText("暴擊");
      await capture(page, "card-draw");
      await expect
        .poll(async () => (await saved(page)).chenxi.hand)
        .toEqual([
          "wall",
          "power",
          "berserk",
          "berserk",
          "dodge",
          "rockskin",
          "critical",
        ]);
      await expect(page.locator("#battle-hand")).toHaveText(
        "戰鬥卡 7（卡匣 0）",
      );
      await page
        .getByRole("dialog", { name: "抽到戰鬥卡" })
        .getByRole("button", { name: "確定" })
        .click();
      await page.getByRole("button", { name: "戰鬥卡 7（卡匣 0）" }).click();
      const hand = page.getByRole("dialog", { name: "戰鬥卡匣" });
      await expect(hand).toContainText("暴擊");
      await hand.getByRole("button", { name: "取消" }).click();
      const captureCards = async (scene: string) => {
        const directory = process.env.CARD_VL2_SCREENSHOTS;
        if (directory)
          await page.screenshot({
            path: `${directory}/${viewport.width}x${viewport.height}/${scene}.jpg`,
            type: "jpeg",
            quality: 88,
          });
      };
      await menu(page, "音訊設定");
      const settings = page.getByRole("dialog", { name: "音訊設定" });
      await expect(
        settings.getByRole("checkbox", { name: "戰鬥限時" }),
      ).toBeChecked();
      await captureCards("07-settings");
      await settings.getByRole("button", { name: "關閉" }).click();
      await page.getByRole("button", { name: "關閉選單" }).click();
      await page.clock.install();
      await menu(page, "平常戰");
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      await page.getByRole("button", { name: "親自戰鬥" }).click();
      const battle = page.locator(".battle-session");
      await expect(page.locator("#roll")).toBeDisabled();
      const cards = battle.locator(".battle-hand button");
      await expect(cards).toHaveCount(8);
      await expect(battle.locator(".battle-card-loan")).toHaveCount(0);
      await expect(
        battle.locator('.battle-hand button[data-card-id^="basic_"]'),
      ).toHaveCount(2);
      await expect(
        battle.getByRole("button", { name: /上一頁|下一頁/ }),
      ).toHaveCount(0);
      await expect(
        battle.locator('[data-battle-action="special"]'),
      ).toHaveCount(0);
      const cardRows = await cards.evaluateAll((nodes) =>
        nodes.map((node) => Math.round(node.getBoundingClientRect().top)),
      );
      expect(
        [...new Set(cardRows)].map(
          (row) => cardRows.filter((y) => y === row).length,
        ),
      ).toEqual(direction.startsWith("portrait") ? [4, 4] : [8]);
      await checkControls(page, viewport);
      await expect(
        battle.locator(".battle-opponent .battle-sprite-crop img"),
      ).toHaveAttribute("alt", "裂稜");
      await capture(page, "hunter-lieleng");
      await captureCards("05-basic-attacks");
      await expect(cards.first()).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(cards.nth(1)).toBeFocused();
      await expect(battle.locator(".battle-special-cue")).toHaveCount(0);
      const stats = battle.locator(".battle-combat-stats");
      await expect(stats).toHaveText(/攻擊力：[\d,.]+防禦力：[\d,.]+/);
      const beforeStats = await stats.textContent();

      const water = battle.locator('button[data-element="水"]').first();
      await water.click();
      await expect(water).toHaveAttribute("aria-pressed", "true");
      await captureCards("01-selection");
      await water.click();

      const berserk = battle.getByRole("button", { name: /^狂化/ }).first();
      await berserk.focus();
      await page.keyboard.press("Space");
      await expect(berserk).toHaveAttribute("aria-pressed", "true");
      await expect(water).toBeDisabled();
      await expect(water).toHaveAttribute("title", "已選火屬性，不能混搭");
      const wood = battle.locator('button[data-element="木"]').first();
      const earth = battle.locator('button[data-element="土"]').first();
      await expect(wood).toBeDisabled();
      await expect(earth).toBeDisabled();
      await captureCards("02-incompatible");
      await berserk.click();
      await expect(water).toBeEnabled();
      await expect(wood).toBeEnabled();
      await expect(earth).toBeEnabled();
      await berserk.click();

      const combo = battle.locator(".battle-combo");
      await battle.getByRole("button", { name: /^暴擊/ }).first().click();
      await expect(combo).toContainText("靈能連鎖・火");
      await expect(combo).toContainText("再 1 張可必殺");
      await captureCards("03-chain");
      await page.clock.runFor(31_000);
      await expect(battle.getByRole("timer")).toHaveText("05");
      await expect(battle.getByRole("timer")).toHaveAttribute(
        "data-urgent",
        "",
      );
      await captureCards("06-five-seconds");
      await battle
        .getByRole("button", { name: "出牌", exact: true })
        .press("Enter");
      await expect(battle.locator(".battle-chain")).toHaveText("靈能連鎖・火");
      await checkArenaCue(page, ".battle-chain");
      await capture(page, "chain");
      await page.clock.runFor(3500);
      expect(await stats.textContent()).not.toBe(beforeStats);
      await expect(stats).toHaveText(/攻擊力：30防禦力：7\.7/);
      await expect(battle.locator(".battle-chain")).toHaveCount(0);
      for (const id of ["power", "berserk", "basic_fire"])
        await battle
          .locator(`.battle-hand button[data-card-id="${id}"]`)
          .first()
          .click();
      const special = battle.getByRole("button", { name: "必殺・拚命三郎" });
      await expect(combo).toContainText("必殺・拚命三郎");
      await expect(battle.locator(".battle-hand button:disabled")).toHaveCount(
        5,
      );
      await expect(special).toBeEnabled();
      await checkControls(page, viewport);
      await captureCards("04-special");
      await special.click();
      await expect(battle.locator(".battle-special-cue")).toHaveText(
        "拚命三郎",
      );
      await checkArenaCue(page, ".battle-special-cue");
      await capture(page, "special");
      await page.clock.runFor(3500);
      await expect(battle.locator(".battle-outcome")).toHaveCount(0);
      await expect(battle.locator(".battle-hand button")).toHaveCount(7);
      for (const id of ["wall", "rockskin", "basic_earth"])
        await battle
          .locator(`.battle-hand button[data-card-id="${id}"]`)
          .first()
          .click();
      await expect(combo).toContainText("必殺・拚命三郎");
      await battle.getByRole("button", { name: "必殺・拚命三郎" }).click();
      await expect(battle.locator(".battle-special-cue")).toHaveText(
        "拚命三郎",
      );
      await page.clock.runFor(3500);
      await page.clock.resume();
      await expect(battle.locator(".battle-outcome")).toHaveText("戰鬥勝利");
      await expect(battleResult(page).locator("dl > div")).toHaveText([
        "回合3",
        /結束時 HP\d+／122/,
        "現金+6,300 元",
        "靈獸經驗+22",
        "靈獸升級爍芯 升到 Lv2",
        "獲得戰鬥卡「暴擊」（D）",
        "獲得道具卡「順風鞋」（D）",
        "追獵者弱點掌握一個弱點（1／3）",
      ]);
      await checkResult(page, viewport.height);
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          cash: city.cash + 6300,
          chenxi: {
            beast: { level: 2, xp: 2 },
            battles: { wins: 1, thugWins: 1, styleWins: 1 },
            weaknesses: 1,
            hand: ["dodge", "critical"],
            hp: 50,
          },
        });
      await capture(page, "victory");
      // Keep the transient cash label mounted while checking its position.
      const pauseCashAnimation = await page.addStyleTag({
        content: ".hud-cash .hud-delta { animation-play-state: paused; }",
      });
      await finishBattle(page);
      await expect(battle).toHaveCount(0);
      const amount = page.locator(".hud-cash .hud-value");
      const delta = page.locator(".hud-cash .hud-delta");
      await expect(amount).toHaveText("76,300 元");
      await expect(delta).toHaveText("+6,300");
      await expect(amount).toBeInViewport({ ratio: 1 });
      await expect(delta).toBeInViewport({ ratio: 1 });
      expect(
        overlaps((await amount.boundingBox())!, (await delta.boundingBox())!),
      ).toBe(false);
      await capture(page, "cash-change");
      await pauseCashAnimation.evaluate((style) =>
        style.parentNode?.removeChild(style),
      );
      await expect.poll(async () => (await saved(page)).turn).toBe(17);
    });

    test("靈能連鎖與靈獸助攻各有傷害，自動結束沿用結算", async ({ page }) => {
      await load(
        page,
        {
          ...readyCity,
          turn: 16,
          stats: { ...readyCity.stats, fitness: 350 },
          chenxi: {
            ...readyCity.chenxi,
            job: "保全",
            story: {
              ...readyCity.chenxi.story,
              shadowIntroSeen: true,
              awakened: true,
            },
            hand: cardIds.slice(0, 8),
          },
        },
        "chenxi",
      );
      await page.clock.install();
      await menu(page, "平常戰");
      await page.getByRole("button", { name: "親自戰鬥" }).click();
      await expect(page.locator(".battle-pages")).toHaveCount(0);
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      await page.getByRole("button", { name: /^急救包/ }).click();
      await page.getByRole("button", { name: /^全體回復/ }).click();
      await page
        .getByRole("button", { name: "出牌", exact: true })
        .press("Enter");
      // If speed gives the opponent the first move, advance past that beat.
      if (await page.locator('.battle-opponent[data-pose="charge"]').count())
        await page.clock.runFor(650);
      await page.clock.runFor(290);
      await expect(
        page.locator('.battle-hit[aria-label^="靈能連鎖・水 −"]'),
      ).toBeInViewport({ ratio: 1 });
      await page.clock.runFor(650);
      await expect(
        page.locator('.battle-hit[aria-label^="爍芯・赫閃 −"]'),
      ).toBeInViewport({ ratio: 1 });
      const skillPlate = page.locator(
        '.battle-skill-plate[data-side="ally"][data-phase="strike"]',
      );
      await expect(skillPlate).toBeVisible();
      await expect(skillPlate.locator("small")).toHaveText("爍芯 助攻");
      await expect(skillPlate.locator("strong")).toHaveText("赫閃");
      await expect(page.locator("[data-assist]")).toHaveText("爍芯 助攻");
      await capture(page, "assist");
      await page.clock.runFor(1010);
      await page.clock.resume();
      await page.getByRole("button", { name: "自動結束" }).click();
      await expect(battleResult(page)).toContainText("+4,410 元");
      await finishBattle(page);
    });

    for (const [scene, level, random] of [
      ["hunter-zhangmu", 1, 0.4],
      ["hunter-shanleng", 1, 0.8],
      ["beast-stage-three", 20, 0.8],
      ["battle-standard", 1, 0.8],
    ] as const) {
      test(`戰鬥美術 ${scene} 載入並完整顯示`, async ({ page }) => {
        const requested = new Set<string>();
        page.on("request", (request) => {
          if (
            request.resourceType() === "image" &&
            request.url().includes("/art/beasts/")
          )
            requested.add(request.url().split("?")[0]);
        });
        await load(
          page,
          {
            ...readyCity,
            gender: level === 20 ? "boy" : "girl",
            chenxi: {
              ...readyCity.chenxi,
              hand: cardIds.slice(0, 8),
              beast: { id: "b1", species: "shuoxin", level, xp: 0 },
            },
          },
          "chenxi",
          random,
        );
        if (scene === "hunter-shanleng") {
          await page.locator(".hud-menu-trigger").click();
          await page.evaluate(() => {
            const rolls = [0.5, 0.4];
            Math.random = () => rolls.shift() ?? 0.8;
          });
          await page.getByRole("button", { name: "平常戰" }).click();
        } else await menu(page, "平常戰");
        await page.getByRole("button", { name: "親自戰鬥" }).click();
        const battle = page.locator(".battle-session");
        if (scene === "hunter-shanleng") {
          await expect(battle.locator(".battle-opponent")).toHaveAttribute(
            "data-sprite",
            "閃稜",
          );
          await expect(battle.locator(".battle-owner")).toHaveText(
            "黑幫手下丙",
          );
        }
        await expect(battle.locator(".battle-hand button")).toHaveCount(8);
        await expect(
          battle.locator(".battle-ally .battle-sprite-crop img"),
        ).toHaveAttribute("alt", level === 20 ? "赫輪" : "爍芯");
        if (scene === "hunter-zhangmu")
          await expect(
            battle.locator(".battle-opponent .battle-sprite-crop img"),
          ).toHaveAttribute("alt", "障幕");
        await checkControls(page, viewport);
        expect(requested.size).toBe(2);
        await capture(page, scene);
      });
    }

    test("自動戰鬥勝利只發七成獎勵", async ({ page }) => {
      await load(page, readyCity, "chenxi");
      await menu(page, "平常戰");
      await page.getByRole("button", { name: "自動戰鬥" }).click();
      await expect(battleResult(page)).toContainText("+1,050 元");
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          cash: city.cash + 1050,
          chenxi: {
            hand: [
              "spark",
              "critical",
              "resonance_fire",
              "rockskin",
              "rockskin",
              "resonance_earth",
              "seal",
              "seal",
              "resonance_thunder",
            ],
            beast: { xp: 8 },
            battles: { wins: 1, styleWins: 0 },
          },
        });
      await finishBattle(page);
    });

    for (const job of ["社會新鮮人", "社工"]) {
      test(`${job}戰敗現金與 HP`, async ({ page }) => {
        await load(
          page,
          {
            ...readyCity,
            turn: 36,
            stats: { ...city.stats, fitness: 0 },
            chenxi: {
              ...readyCity.chenxi,
              story: {
                ...readyCity.chenxi.story,
                shadowIntroSeen: true,
                awakened: true,
              },
              hp: 1,
              job,
            },
          },
          "chenxi",
        );
        await menu(page, "平常戰");
        await page.getByRole("button", { name: "自動戰鬥" }).click();
        await expect(page.locator(".battle-outcome")).toHaveText("戰鬥落敗");
        await expect(battleResult(page).locator("dl > div")).toHaveText([
          "回合1",
          "結束時 HP18／60",
          ...(job === "社工" ? [] : ["現金−7,000 元"]),
        ]);
        await checkResult(page, viewport.height);
        if (job !== "社工") await capture(page, "defeat");
        await expect
          .poll(() => saved(page))
          .toMatchObject({
            cash: job === "社工" ? city.cash : 63000,
            chenxi: { hp: 18, battles: { losses: 1 } },
          });
        await finishBattle(page);
        await expect.poll(async () => (await saved(page)).chenxi.hp).toBe(24);
      });
    }
  });
}

const districtTile = (page: Page, id: number) =>
  page.locator(`.board-tile[data-tile="${id}"]`);

for (const [direction, viewport, rotated] of [
  ["landscape", { width: 1280, height: 720 }, { width: 390, height: 844 }],
  ["portrait", { width: 390, height: 844 }, { width: 1280, height: 720 }],
] as const) {
  test.describe(`晨曦市街區 ${direction}`, () => {
    test.use({ viewport });

    async function capture(page: Page, name: string) {
      if (process.env.CHENXI_TILE_SCREENSHOTS)
        await page.screenshot({
          path: `${process.env.CHENXI_TILE_SCREENSHOTS}/${name}-${direction}.png`,
          animations: "disabled",
        });
    }

    test("街區圖、預載、所有權與方向切換", async ({ page }) => {
      const textures = new Set<string>();
      page.on("request", (request) => {
        if (
          request.resourceType() === "image" &&
          /\/board-art\/chenxi\/[^/]+-clay\.webp$/.test(
            new URL(request.url()).pathname,
          )
        )
          textures.add(request.url());
      });
      await load(page, readyCity, "chenxi");
      await expect(page.locator('.paver-top[href*="chenxi/"]')).toHaveCount(56);
      expect(textures.size).toBe(19);
      const states = [
        [1, 1],
        [4, 2],
        [7, 3],
        [11, -1],
        [14, -2],
        [17, -3],
        [19, 2],
        [22, -1],
        [25, 0],
        [28, 1],
        [31, 3],
        [34, -2],
        [38, 2],
        [41, 1],
        [44, -3],
      ];
      await menu(page, "示範：街區各狀態");
      async function checkStates() {
        for (const [id, signedLevel] of states) {
          const tile = districtTile(page, id);
          const owner =
            signedLevel > 0 ? "mine" : signedLevel < 0 ? "rival" : "none";
          const level = Math.abs(signedLevel);
          await expect(tile).toHaveAttribute("data-owner", owner);
          await expect(tile).toHaveAttribute("data-level", String(level));
          await expect(tile.locator(".paver-top")).toHaveAttribute(
            "href",
            new RegExp(
              level
                ? `blank-${owner}-lv${level}\\.webp`
                : "chenxi-district-clay",
            ),
          );
          await expect(tile).toHaveAttribute(
            "aria-label",
            level
              ? `街區・${owner === "mine" ? "我方" : "影"} ${level} 級`
              : "街區",
          );
          await expect(
            tile.locator('use[href="#clay-body"]').first(),
          ).toHaveAttribute(
            "fill",
            { mine: "#2a4aa8", rival: "#a6283a", none: "#55755b" }[owner],
          );
        }
      }
      await checkStates();
      expect(await saved(page)).toMatchObject({
        cash: readyCity.cash,
        turn: readyCity.turn,
        chenxi: { job: readyCity.chenxi.job },
      });
      if (direction === "portrait") await menu(page, "看全圖");
      await capture(page, "01-district-states");
      await page.setViewportSize(rotated);
      await expect
        .poll(() => page.locator(".board-track").getAttribute("viewBox"))
        .toBe(direction === "portrait" ? "0 0 1280 720" : "0 0 720 1280");
      await checkStates();
      await page.reload();
      await page.getByRole("button", { name: "繼續遊戲" }).click();
      await page.locator("#use-0").click();
      await checkStates();
    });

    test("扣過路費、完成強制收購、放棄與解鎖", async ({ page }) => {
      await load(page, { ...readyCity, cash: 200000 }, "chenxi");
      if (direction === "landscape") await menu(page, "看全圖");
      await menu(page, "跳到對手街區");
      const tile = districtTile(page, 1);
      const node = await tile.elementHandle();
      await expect(tile).toHaveAttribute("data-owner", "rival");
      await expect(prompt(page)).toContainText("晨光西町一・過路費");
      await expect(prompt(page)).toContainText(
        "這塊街區是影的，過路費 NT$16,000",
      );
      await expect(page.locator("#roll")).toBeDisabled();
      await capture(page, "02-rival-toll");
      await page.keyboard.press("Escape");
      await expect(prompt(page)).toContainText("晨光西町一・過路費");
      await confirm(page);
      await expect.poll(async () => (await saved(page)).cash).toBe(184000);
      await prompt(page)
        .getByRole("button", { name: "強制收購 NT$80,000" })
        .click();
      await expect(tile.locator(".paver-top")).toHaveAttribute(
        "href",
        /mine-lv2/,
      );
      expect(await node!.getAttribute("data-owner")).toBe("mine");
      await expect(page.locator(".board-pawn")).toHaveAttribute(
        "data-tile",
        "1",
      );
      await expect(page.locator("#roll")).toBeEnabled();
      expect(await saved(page)).toMatchObject({
        cash: 104000,
        turn: 1,
        chenxi: {
          districts: { 1: { owner: "player", level: 2, invested: 80000 } },
        },
      });
      await capture(page, "03-buyout");
      await menu(page, "跳到對手街區");
      await confirm(page);
      await prompt(page).getByRole("button", { name: "放棄" }).click();
      await expect(districtTile(page, 4)).toHaveAttribute(
        "data-owner",
        "rival",
      );
      await expect(page.locator("#roll")).toBeEnabled();
      const trigger = page.locator("[aria-controls=hud-menu]:visible").first();
      await trigger.click();
      await expect(
        page.getByRole("button", { name: "跳到對手街區" }),
      ).toBeVisible();

      if (process.env.CHENXI_TILE_SCREENSHOTS) {
        await trigger.click();
        await menu(page, "示範：街區各狀態");
        await menu(page, "跳到捷運");
        await prompt(page).getByRole("button", { name: "留在本站" }).click();
        await expect(page.locator("#roll")).toBeEnabled();
        await capture(page, "04-metro-and-owned");
        await menu(page, "跳到自己的街區");
        await page.getByRole("button", { name: "不換", exact: true }).click();
        await prompt(page).getByRole("button", { name: "放棄" }).click();
        await expect(page.locator("#roll")).toBeEnabled();
        await capture(page, "05-pawn-on-district");
      }
    });

    test("一般擲骰踩到對手街區，Escape 放棄收購", async ({ page }) => {
      await load(page, {
        ...readyCity,
        boardTile: 2,
        cash: 100000,
        chenxi: {
          ...readyCity.chenxi,
          districts: { 4: { owner: "其他持有人", level: 2, invested: 40000 } },
        },
      });
      await expect(page.locator("[data-chenxi-debug]")).toHaveCount(0);
      await page.locator("#roll").click();
      await expect(prompt(page)).toContainText("這塊街區是其他持有人的");
      await confirm(page);
      await expect(prompt(page)).toContainText("強制收購 NT$80,000");
      await page.keyboard.press("Escape");
      await expect(page.locator("#roll")).toBeEnabled();
      expect(await saved(page)).toMatchObject({
        cash: 84000,
        turn: 1,
        chenxi: { districts: { 4: { owner: "其他持有人", level: 2 } } },
      });
      await expect(districtTile(page, 4)).toHaveAttribute(
        "aria-label",
        "街區・其他持有人 2 級",
      );
    });

    test("現金不足時立即移除抵債街區並記入欠款", async ({ page }) => {
      await load(
        page,
        {
          ...readyCity,
          cash: 100,
          chenxi: {
            ...readyCity.chenxi,
            debt: 20,
            districts: {
              1: { owner: "player", level: 2, invested: 1000 },
              4: { owner: "player", level: 1, invested: 500 },
              7: { owner: "shadow", level: 3, invested: 5000 },
            },
          },
        },
        "chenxi",
      );
      await menu(page, "跳到對手街區");
      await confirm(page);
      await expect(prompt(page)).toContainText("已賣掉 2 塊街區");
      await expect(prompt(page)).toContainText("還欠 NT$2,400");
      for (const id of [1, 4]) {
        await expect(districtTile(page, id)).toHaveAttribute(
          "data-owner",
          "none",
        );
        await expect(
          districtTile(page, id).locator(".paver-top"),
        ).toHaveAttribute("href", /chenxi-district-clay/);
      }
      expect(await saved(page)).toMatchObject({
        cash: 0,
        chenxi: { debt: 2420 },
      });
      expect(Object.keys((await saved(page)).chenxi.districts)).toEqual(["7"]);
      await confirm(page);
      await expect(prompt(page)).toBeHidden();
      await expect(page.locator("#roll")).toBeEnabled();
    });
  });
}

for (const [scenario, hand, expectedHand] of [
  ["未選牌", ["spring"], ["critical"]],
  ["單選萬用卡", ["wall", "charge"], ["critical"]],
  ["三張同屬性", ["wall", "power", "berserk", "charge"], ["wall", "critical"]],
  ["選中一般攻擊", ["spring"], ["critical"]],
] as const) {
  test(`戰鬥限時到期自動選牌・${scenario}`, async ({ page }) => {
    await load(
      page,
      {
        ...readyCity,
        stats: { ...readyCity.stats, fitness: 350 },
        chenxi: {
          ...readyCity.chenxi,
          job: "保全",
          jobLevel: 3,
          hand: [...hand],
        },
      },
      "chenxi",
    );
    await page.clock.install();
    await menu(page, "平常戰");
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.getByRole("button", { name: "親自戰鬥" }).click();

    const battle = page.locator(".battle-session");
    const timer = battle.getByRole("timer");
    const playerHp = Number(
      await battle
        .getByRole("progressbar", { name: "主角 HP" })
        .getAttribute("max"),
    );
    await expect(timer).toHaveText("36");
    if (scenario === "單選萬用卡" || scenario === "三張同屬性")
      await battle.getByRole("button", { name: /^萬用卡/ }).click();
    if (scenario === "單選萬用卡") {
      await expect(
        battle.getByRole("button", { name: "出牌", exact: true }),
      ).toBeDisabled();
      await expect(battle.locator(".battle-combo")).toHaveText(
        "需要搭配同屬性卡",
      );
    } else if (scenario === "三張同屬性") {
      await battle.getByRole("button", { name: /^力量加倍/ }).click();
      await battle.getByRole("button", { name: /^狂化/ }).click();
      await expect(battle.locator(".battle-special-cue")).toHaveCount(0);
    } else if (scenario === "選中一般攻擊") {
      const basic = battle.getByRole("button", { name: /^一般攻擊/ }).first();
      await expect(battle.locator(".battle-card-loan")).toHaveCount(0);
      await basic.click();
      await expect(basic).toHaveAttribute("aria-pressed", "true");
    } else {
      const reportHidden = (hidden: boolean) =>
        page.evaluate((value) => {
          Object.defineProperty(document, "hidden", {
            configurable: true,
            value,
          });
          document.dispatchEvent(new Event("visibilitychange"));
        }, hidden);
      await page.clock.runFor(4000);
      await expect(timer).toHaveText("32");
      await reportHidden(true);
      await page.clock.fastForward(60_000);
      await expect(timer).toHaveText("32");
      await expect(battle).toHaveAttribute("data-round", "0");
      await reportHidden(false);
      await page.clock.runFor(27_000);
      await battle.getByRole("button", { name: "道具", exact: true }).click();
      await expect(
        page.getByRole("dialog", { name: "戰鬥道具" }),
      ).toBeVisible();
    }

    if (scenario !== "未選牌") await page.clock.runFor(31_000);
    await expect(timer).toHaveText("05");
    await page.clock.runFor(4999);
    await expect(battle).toHaveAttribute("data-round", "0");
    await page.clock.runFor(1);
    await expect(battle).toHaveAttribute("data-round", "1");
    await expect(timer).toHaveText("00");
    await expect(page.getByRole("dialog", { name: "戰鬥道具" })).toHaveCount(0);
    if (scenario === "單選萬用卡" || scenario === "三張同屬性")
      await expect(battle.locator(".battle-special-cue")).toHaveText(
        "絕對守衛",
      );
    else
      await expect(battle.locator(".battle-chain")).toHaveText("靈能連鎖・水");
    await page.clock.runFor(290);
    await expect(battle.locator(".battle-opponent .battle-hit")).toBeVisible();
    await page.clock.runFor(3000);
    const result = battleResult(page);
    await expect(result).toContainText("+1,500 元");
    await expect(battle.locator(".battle-log")).toHaveText("");
    await expect
      .poll(() => saved(page))
      .toMatchObject({
        cash: city.cash + 1500,
        chenxi: {
          hand: expectedHand,
          hp: playerHp,
          battles: { wins: 1, styleWins: 1 },
        },
      });
    await page.clock.fastForward(40_000);
    await expect(battle).toHaveAttribute("data-round", "1");
    await expect(result).toBeVisible();
  });
}

test("關閉戰鬥限時可跨重新整理，戰鬥不倒數或自動出招", async ({ page }) => {
  await load(page, readyCity, "chenxi");
  await page.reload();
  await page.getByText("其他", { exact: true }).click();
  await page.locator("#title-audio").click();
  const settings = page.getByRole("dialog", { name: "音訊設定" });
  const timerSetting = settings.getByRole("checkbox", { name: "戰鬥限時" });
  await timerSetting.uncheck();
  await settings.getByRole("button", { name: "關閉" }).click();
  await page.reload();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("virtual-life-web.battle") ?? "{}")
            .timer,
      ),
    )
    .toBe(false);
  await page.getByRole("button", { name: "繼續遊戲" }).click();
  await page.locator("#use-0").click();
  await menu(page, "音訊設定");
  await expect(timerSetting).not.toBeChecked();
  await settings.getByRole("button", { name: "關閉" }).click();
  await page.getByRole("button", { name: "關閉選單" }).click();
  await page.clock.install();
  await menu(page, "平常戰");
  await page.getByRole("button", { name: "親自戰鬥" }).click();
  const battle = page.locator(".battle-session");
  await expect(battle.getByRole("timer")).toHaveCount(0);
  await page.clock.fastForward(72_000);
  await expect(battle).toHaveAttribute("data-round", "0");
  await expect
    .poll(() => saved(page))
    .toMatchObject({
      cash: city.cash,
      chenxi: { hand: readyCity.chenxi.hand, battles: { wins: 0 } },
    });
});
