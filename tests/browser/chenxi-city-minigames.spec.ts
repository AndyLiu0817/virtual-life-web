import {
  expect,
  test,
  type Locator,
  type Page,
  type TestInfo,
} from "@playwright/test";
import {
  cityMinigameIds,
  cityMinigameNames,
  type CityMinigameId,
} from "../../src/data/chenxi-city-minigames";
import { commuteRewards, commuteRush } from "../../src/data/chenxi-story";
import { startCityRun } from "../../src/game/chenxi-city-minigames";
import { shortestPath } from "../../src/game/chenxi-city-minigames/taxi";
import { createSave, type Save } from "../../src/game/saves";
import { experiencedCity } from "./tutorial-fixtures";
import { jumpPolishTile } from "./polish-fixtures";

const key = "virtual-life-web:v3:slot:0";
const city = experiencedCity({
  ...createSave({
    name: "晨曦玩家",
    gender: "girl",
    birthday: { month: 3, day: 14 },
    bloodType: "A",
  }),
  education: "university",
  cash: 70_000,
  stats: { intellect: 600, morality: 600, charm: 600, fitness: 500 },
});
const ready: Save = {
  ...city,
  chenxi: {
    ...city.chenxi,
    introSeen: true,
    beast: { id: "b1", species: "shuoxin", level: 1, xp: 0 },
  },
};

async function open(page: Page, save = ready) {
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
  await expect(page.locator("#roll")).toBeEnabled({ timeout: 15_000 });
}

function saved(page: Page): Promise<Save> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);
}

async function debugGame(page: Page, id: CityMinigameId) {
  const button = page.getByRole("button", {
    name: `小遊戲：${cityMinigameNames[id]}`,
    exact: true,
  });
  if (!(await button.isVisible()))
    await page.locator("[aria-controls=hud-menu]:visible").first().click();
  await expect(button).toHaveAttribute("data-chenxi-debug", `minigame-${id}`);
  await button.click();
  const dialog = page.getByRole("dialog", {
    name: cityMinigameNames[id],
    exact: true,
  });
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  return dialog;
}

async function capture(page: Page, info: TestInfo, label: string) {
  const directory = process.env.CHENXI_BATCH2_SCREENSHOTS;
  const viewport = page.viewportSize()!;
  const file = `${viewport.width}x${viewport.height}-${label}.png`;
  const path = directory ? `${directory}/${file}` : info.outputPath(file);
  await page.screenshot({ path, animations: "disabled" });
  await info.attach(label, { path, contentType: "image/png" });
}

async function center(locator: Locator) {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function operate(page: Page, dialog: Locator, id: CityMinigameId) {
  const viewport = page.viewportSize()!;
  const { width, height } = viewport;
  switch (id) {
    case "commute":
      await dialog.getByRole("button", { name: "向左" }).click();
      await page.clock.runFor(3250);
      return;
    case "delivery":
      await page.mouse.move(width * 0.64, height * 0.61);
      await page.mouse.down();
      await page.mouse.move(width * 0.31, height * 0.61, { steps: 8 });
      await page.mouse.up();
      expect((await center(dialog.locator(".delivery-player"))).x).toBeCloseTo(
        width * 0.27,
        0,
      );
      await page.clock.runFor(5200);
      return;
    case "stock":
      await dialog.getByRole("button", { name: "買", exact: true }).click();
      await expect(
        dialog.getByRole("button", { name: "買", exact: true }),
      ).toBeDisabled();
      await page.clock.runFor(5100);
      await dialog.getByRole("button", { name: "賣", exact: true }).click();
      await expect(
        dialog.getByRole("button", { name: "賣", exact: true }),
      ).toBeDisabled();
      return;
    case "photo":
      await page.clock.runFor(3300);
      await dialog.getByRole("button", { name: "快門" }).click();
      return;
    case "boba": {
      const order = (await dialog.locator(".boba-order").innerText())
        .replace(/^訂單\s*/, "")
        .split(" ＋ ");
      for (const ingredient of order)
        await dialog
          .getByRole("button", { name: ingredient, exact: true })
          .click();
      await expect(dialog.locator(".boba-feedback")).toContainText("出杯");
      return;
    }
    case "taxi": {
      const state = startCityRun("taxi", 0, viewport);
      if (state.id !== "taxi") throw new Error("Expected taxi");
      const path = shortestPath(
        state.edges,
        state.start,
        state.goal,
        new Set(Object.keys(state.roads)),
      );
      const from = state.nodes[path[0]];
      await page.mouse.move(from.x * width, from.y * height);
      await page.mouse.down();
      for (const node of path.slice(1)) {
        const to = state.nodes[node];
        await page.mouse.move(to.x * width, to.y * height, { steps: 6 });
      }
      await page.mouse.up();
      await page.clock.runFor(700);
      await expect(dialog.locator(".taxi-route")).not.toHaveAttribute(
        "points",
        /^\S+$/,
      );
      return;
    }
    case "window": {
      const point = await center(dialog.locator(".window-dirt").first());
      await page.mouse.move(point.x - 35, point.y);
      await page.mouse.down();
      await page.mouse.move(point.x + 35, point.y, { steps: 6 });
      await page.mouse.move(point.x - 35, point.y, { steps: 6 });
      await page.mouse.up();
      await expect(dialog.locator(".city-mg-meter")).toContainText("2 分");
      await page.clock.runFor(2600);
      return;
    }
    case "docs": {
      const label = await dialog
        .locator(".docs-file .city-mg-mark")
        .getAttribute("aria-label");
      const from = await center(dialog.locator(".docs-file"));
      const to = await center(
        dialog.getByRole("button", { name: `${label}資料夾` }),
      );
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 10 });
      await page.mouse.up();
      await expect(dialog.locator(".city-mg-meter")).toContainText("2 分");
      return;
    }
    case "ringtoss":
      await page.mouse.move(width * 0.5, height * 0.85);
      await page.mouse.down();
      await page.clock.runFor(425);
      await page.mouse.up();
      await page.clock.runFor(300);
      await expect(dialog.locator(".ring-flight")).toBeVisible();
      return;
  }
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test.describe(`晨曦市遊戲 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });
    test.describe.configure({ timeout: 90_000 });
    for (const id of cityMinigameIds) {
      test(`${cityMinigameNames[id]}實際操作與結算`, async ({ page }, info) => {
        await open(page);
        const before = await saved(page);
        const dialog = await debugGame(page, id);
        await expect(
          page.getByRole("dialog", { name: "遊戲格", exact: true }),
        ).toHaveCount(0);
        if (id !== "commute") {
          const background = dialog.locator(".city-mg-backdrop img");
          const orientation =
            viewport.height > viewport.width ? "portrait" : "landscape";
          await expect
            .poll(() =>
              background.evaluate((img: HTMLImageElement) => img.currentSrc),
            )
            .toContain(`bg_${orientation}`);
          await expect
            .poll(() =>
              background.evaluate((img: HTMLImageElement) => img.naturalWidth),
            )
            .toBeGreaterThan(0);
        }
        await page.clock.install();
        await page.clock.pauseAt(new Date(Date.now() + 1000));
        await dialog.getByRole("button", { name: "開始", exact: true }).click();
        await page.keyboard.press("Escape");
        await expect(dialog).toBeVisible();
        await operate(page, dialog, id);
        await capture(page, info, `${id}-play`);
        if (id === "taxi") {
          await page.clock.fastForward(2100);
          await expect(dialog.locator(".city-mg-meter")).toContainText("5 分");
        }
        await page.clock.fastForward(30_100);
        if (id === "commute") await page.clock.fastForward(2_500);
        const result = page.getByRole("dialog", {
          name: `${cityMinigameNames[id]}・結算`,
          exact: true,
        });
        await expect(result).toBeVisible();
        const tier = (await result.getByText(/^[SABC] 級$/).innerText())[0] as
          "S" | "A" | "B" | "C";
        await expect(result.getByText(/^\d+ 分$/)).toBeVisible();
        await capture(page, info, `${id}-result`);
        await result.getByRole("button", { name: "確定" }).click();
        await expect(result).toBeHidden();
        await expect(page.locator("#roll")).toBeEnabled();
        const after = await saved(page);
        expect(after.cash).toBe(before.cash + commuteRewards[tier].cash);
        expect(after.turn).toBe(before.turn);
        expect(after.boardTile).toBe(before.boardTile);
        expect(after.chenxi.lastGame).toBe(id);
      });
    }

    test("除錯跳過拿 B，落地教學只出現一次並排除上一款", async ({ page }) => {
      await open(page, {
        ...ready,
        tutorial: { ...ready.tutorial, cityGame: false },
      });
      const initial = await saved(page);
      const debug = await debugGame(page, "commute");
      await debug.getByRole("button", { name: /跳過/ }).click();
      await page.getByRole("button", { name: "確定" }).click();
      expect((await saved(page)).tutorial.cityGame).toBe(false);
      await expect(page.locator("#roll")).toBeEnabled();

      const encountered: CityMinigameId[] = ["commute"];
      for (let i = 0; i < 4; i++) {
        await jumpPolishTile(
          page,
          commuteRush.tiles[i % commuteRush.tiles.length],
        );
        const tutorial = page.getByRole("dialog", {
          name: "遊戲格",
          exact: true,
        });
        if (i === 0) {
          await expect(tutorial).toContainText("晨曦市有 9 種");
          await expect(
            page.getByRole("button", { name: "開始", exact: true }),
          ).toHaveCount(0);
          await tutorial.getByRole("button", { name: "知道了" }).click();
        }
        const game = page.locator(
          ".city-minigame[open], .chenxi-commute[open]",
        );
        await expect(game).toBeVisible();
        await expect(tutorial).toHaveCount(0);
        await game
          .getByRole("button", { name: "跳過（直接拿 B 級獎勵）" })
          .click();
        await expect(game).toContainText("B 級");
        await expect(game).toContainText("NT$1,000");
        await game.getByRole("button", { name: "確定" }).click();
        await expect(page.locator("#roll")).toBeEnabled();
        const after = await saved(page);
        expect(after.tutorial.cityGame).toBe(true);
        expect(after.chenxi.lastGame).toBeDefined();
        expect(after.chenxi.lastGame).not.toBe(encountered.at(-1));
        expect(after.cash).toBe(initial.cash + (i + 2) * commuteRewards.B.cash);
        encountered.push(after.chenxi.lastGame!);
      }
      expect(encountered.slice(0, 2)).toEqual(["commute", "delivery"]);
    });
  });
}
