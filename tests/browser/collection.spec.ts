import { expect, test, type Locator, type Page } from "@playwright/test";
import { chooseClub } from "../../src/game/clubs";
import { collectionKey } from "../../src/game/collection";
import { createSave } from "../../src/game/saves";
import { loadBatch4ab } from "./batch4ab-fixtures";

test.describe.configure({ timeout: 60_000 });

const slotKey = "virtual-life-web:v3:slot:0";
const collectionDialog = (page: Page) =>
  page.getByRole("dialog", { name: "圖鑑", exact: true });
const button = (scope: Page | Locator, name: string) =>
  scope.getByRole("button", { name, exact: true });

async function titleCollection(page: Page) {
  await page.getByText("其他", { exact: true }).click();
  await button(page.locator(".title-extras"), "圖鑑").click();
  const dialog = collectionDialog(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

async function checkControls(scope: Locator) {
  expect(
    await scope.evaluate((root) => {
      const elements = [
        document.documentElement,
        root,
        ...root.querySelectorAll(".collection-scroll"),
      ];
      const overflows = elements.some(
        (element) => element.scrollWidth > element.clientWidth + 1,
      );
      const boxes = Array.from(
        root.querySelectorAll("button, summary"),
        (control) => control.getBoundingClientRect(),
      ).filter(({ width, height }) => width > 0 && height > 0);
      return {
        overflows,
        undersized: boxes.filter(({ height }) => height < 44).length,
        overlapping: boxes.some((a, i) =>
          boxes
            .slice(i + 1)
            .some(
              (b) =>
                a.left < b.right &&
                b.left < a.right &&
                a.top < b.bottom &&
                b.top < a.bottom,
            ),
        ),
      };
    }),
  ).toEqual({ overflows: false, undersized: 0, overlapping: false });
}

const profile = createSave({
  name: "小晴",
  gender: "girl",
  birthday: { month: 5, day: 13 },
  bloodType: "A",
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 360, height: 780 },
  { width: 1280, height: 800 },
]) {
  test.describe(`圖鑑 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, reducedMotion: "reduce" });
    test("標題其他選單、六個分頁、卡片小分頁與鎖定提示", async ({ page }) => {
      await page.goto("/");
      const dialog = await titleCollection(page);
      const grid = dialog.locator(".collection-grid");
      const count = dialog.locator(".collection-count");
      await expect(count).toHaveText("已收集 0／11");
      expect(
        await grid.evaluate(
          (node) =>
            getComputedStyle(node).gridTemplateColumns.split(" ").length,
        ),
      ).toBe(viewport.width < viewport.height ? 3 : 6);
      await expect(button(dialog, "？？？")).toHaveCount(11);
      await checkControls(dialog);
      await button(dialog, "？？？").first().click();
      const locked = page.getByRole("dialog", { name: "尚未解鎖" });
      await expect(locked).toBeVisible();
      await button(locked, "關閉").click();

      await button(dialog, "卡片").click();
      for (const [label, expected] of [
        ["戰鬥卡", 35],
        ["地圖卡", 24],
        ["收集卡", 120],
      ] as const) {
        await button(dialog, label).click();
        await expect(count).toHaveText(`已收集 0／${expected}`);
        await expect(button(dialog, "？？？")).toHaveCount(expected);
        await checkControls(dialog);
      }
      const scroll = dialog.locator(".collection-scroll");
      expect(
        await scroll.evaluate((node) => node.scrollHeight > node.clientHeight),
      ).toBe(true);
      await button(dialog, "職業").click();
      await expect(count).toHaveText("已收集 0／42");
      await expect(grid.locator("button").first()).toContainText("社會新鮮人");
      await checkControls(dialog);
      await button(dialog, "結局").click();
      await expect(count).toHaveText("已收集 0／5");
      await checkControls(dialog);
      await button(dialog, "成就").click();
      await expect(count).toHaveText("已收集 0／24");
      await checkControls(dialog);
      await button(dialog, "外觀").click();
      await expect(count).toHaveText("已收集 0／4");
      await checkControls(dialog);
      await button(dialog, "關閉").click();
      await expect(dialog).toHaveCount(0);
      await checkControls(page.locator(".title-extras"));
      await expect(button(page, "從頭開始")).toBeVisible();
    });

    test("開局觸發成就提示，棋盤選單關閉後回到原棋盤，重新整理保留紀錄", async ({
      page,
    }) => {
      await page.goto("/");
      await button(page, "從頭開始").click();
      await page.getByLabel("名字").fill(profile.name);
      await button(page, "查看開局結果").click();
      await button(page, "確認開局").click();
      const opening = page.getByRole("dialog", { name: "失蹤人口" });
      await button(opening, "下一頁").click();
      await button(opening, "繼續").click();
      const toast = page.getByText("成就解鎖：踏出第一步", { exact: true });
      await expect(toast).toBeVisible();
      await expect(toast).toHaveCSS("pointer-events", "none");
      await expect(toast).toHaveCSS("animation-name", "achievement-fade");
      await page.getByRole("button", { name: /研習社/ }).click();
      await expect(
        page.getByText("成就解鎖：社團新鮮人", { exact: true }),
      ).toBeVisible();
      await expect(toast).toHaveCount(0);

      const board = page.getByRole("heading", { name: "國中棋盤" });
      const roll = page.locator("#roll");
      await expect(board).toBeVisible();
      await expect(roll).toBeEnabled();
      const saved = await page.evaluate(
        (key) => localStorage.getItem(key),
        slotKey,
      );
      await button(page, "選單").click();
      await checkControls(page.locator("#hud-menu"));
      await button(page.locator("#hud-menu"), "圖鑑").click();
      const dialog = collectionDialog(page);
      await button(dialog, "成就").click();
      await expect(dialog.locator(".collection-count")).toHaveText(
        "已收集 2／24",
      );
      await expect(
        dialog.getByText("踏出第一步", { exact: true }),
      ).toBeVisible();
      await button(dialog, "關閉").click();
      await expect(board).toBeVisible();
      await expect(roll).toBeEnabled();
      expect(
        await page.evaluate((key) => localStorage.getItem(key), slotKey),
      ).toBe(saved);

      await page.evaluate((key) => localStorage.removeItem(key), slotKey);
      await page.reload();
      const reopened = await titleCollection(page);
      await button(reopened, "成就").click();
      await expect(reopened.locator(".collection-count")).toHaveText(
        "已收集 2／24",
      );
      await expect(
        reopened.getByText("社團新鮮人", { exact: true }),
      ).toBeVisible();
    });
  });
}

test("從所有舊存檔格補登，收集卡沿用最近一次存檔的性別圖", async ({ page }) => {
  await page.addInitScript(
    ({ slotKey, profile }) => {
      localStorage.setItem(
        slotKey,
        JSON.stringify({
          ...profile,
          gender: "boy",
          updatedAt: "2026-01-01T00:00:00.000Z",
          cards: ["junior-good-01"],
        }),
      );
      localStorage.setItem(
        "virtual-life-web:v3:slot:2",
        JSON.stringify({
          ...profile,
          updatedAt: "2026-02-01T00:00:00.000Z",
          cards: ["junior-good-02"],
        }),
      );
    },
    { slotKey, profile },
  );
  await page.goto("/");
  const dialog = await titleCollection(page);
  await button(dialog, "卡片").click();
  await button(dialog, "收集卡").click();
  await expect(dialog.locator(".collection-count")).toHaveText("已收集 2／120");
  const unlocked = dialog
    .locator('.collection-entry[data-locked="false"]')
    .first();
  await expect(unlocked.locator("img")).toHaveAttribute(
    "src",
    /junior-good-01_f\.webp/,
  );
  await unlocked.click();
  const detail = page.locator(".collection-detail");
  await expect(detail.locator("img").last()).toHaveAttribute(
    "src",
    /junior-good-01_f\.webp/,
  );
  await button(detail, "關閉").click();
  await expect(dialog).toBeVisible();
});

test("選擇型事件在做出選擇時才直接累計一次", async ({ page }) => {
  const saved = chooseClub(profile, "junior", "study");
  await loadBatch4ab(
    page,
    { ...saved, boardTile: 29, previousTile: 28 },
    [0.3, 0.1, 0.1, 0.8, 0, 0.575],
  );
  const choices = page.locator(".activity-dialog[open]");
  const count = () =>
    page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!).stats.choiceEvents,
      collectionKey,
    );
  await page.locator("#roll").click();
  await expect(choices).toContainText("白鷺鷥補習班");
  expect(await count()).toBe(0);
  await choices.getByRole("button", { name: /免費教大家/ }).click();
  await expect.poll(count).toBe(1);
});
