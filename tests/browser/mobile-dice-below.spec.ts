import { expect, test, type Page } from "@playwright/test";
import { enterChenxi } from "../../src/game/chenxi";
import { createSave } from "../../src/game/saves";

const city = enterChenxi(
  createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
);

async function loadBoard(page: Page, shadowActive = false) {
  await page.addInitScript(
    (save) => {
      localStorage.setItem("virtual-life-web:v3:slot:0", JSON.stringify(save));
      Math.random = () => 0;
    },
    {
      ...city,
      boardTile: 4,
      previousTile: 3,
      chenxi: {
        ...city.chenxi,
        introSeen: true,
        story: { ...city.chenxi.story, shadowIntroSeen: shadowActive },
        shadow: { ...city.chenxi.shadow, active: shadowActive },
      },
    },
  );
  await page.goto("/");
  await page.getByRole("button", { name: "繼續遊戲" }).click();
  await page.locator("#use-0").click();
  await expect(page.locator("#roll")).toBeEnabled();
}

async function rollToCard(page: Page, result: string) {
  await page.locator("#roll").click();
  const card = page.getByRole("dialog", { name: "抽到戰鬥卡" });
  await card.getByRole("button", { name: "確定", exact: true }).click();
  await expect(page.locator("#roll")).toBeEnabled();
  await expect(page.locator("#dice-total")).toHaveText(result);
}

async function capture(page: Page, name: string) {
  const dir = process.env.DICE_SCREENSHOTS;
  if (!dir) return;
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images]
        .filter((img) => img.currentSrc)
        .map((img) => img.decode()),
    );
  });
  await page.screenshot({
    path: `${dir}/${name}.jpg`,
    quality: 90,
    animations: "disabled",
  });
}

test.use({ reducedMotion: "reduce" });

test("1280×800 橫向骰子固定右下，點數位於骰子上方", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await loadBoard(page);
  await rollToCard(page, "共 2 點");

  const area = page.locator(".board-roll");
  await expect(area).toHaveCSS("position", "fixed");
  await expect(area).toHaveCSS("flex-direction", "column-reverse");
  const roll = (await page.locator("#roll").boundingBox())!;
  const result = (await page.locator(".hud-roll-result").boundingBox())!;
  expect(roll.x + roll.width).toBe(1260);
  expect(roll.y + roll.height).toBe(780);
  expect(result.y + result.height).toBeLessThan(roll.y);
  expect(result.x + result.width).toBe(1260);
  await test.info().attach("1280×800 座標", {
    body: JSON.stringify({ roll, result }),
    contentType: "application/json",
  });
  await capture(page, "1280x800-player");
});

async function portraitLayout(page: Page) {
  const layout = await page.locator(".hud-bottom").evaluate((hud) => {
    const rect = (node: Element) => node.getBoundingClientRect().toJSON();
    const boxes = (selector: string) => rect(hud.querySelector(selector)!);
    const result = boxes(".hud-roll-result");
    const fits = (selector: string, frame: DOMRect) => {
      const node = hud.querySelector(selector)!;
      const range = document.createRange();
      range.selectNodeContents(node);
      return (
        node.scrollWidth <= node.clientWidth &&
        [...range.getClientRects()].every(
          (box) =>
            box.left >= frame.left &&
            box.right <= frame.right &&
            box.top >= frame.top &&
            box.bottom <= frame.bottom,
        )
      );
    };
    return {
      hud: rect(hud),
      map: rect(document.querySelector(".board-map")!),
      roll: boxes("#roll"),
      mapHand: boxes("#map-hand"),
      result,
      menu: boxes(".hud-menu-trigger"),
      area: boxes(".board-roll"),
      avatar: boxes(".hud-avatar-mobile"),
      diceFit: fits(".dice", result),
      totalFits: fits("#dice-total", result),
      menuFits: fits(".hud-menu-trigger", boxes(".hud-menu-trigger")),
    };
  });
  const { width, height } = page.viewportSize()!;
  const { hud, map, roll, result, menu, area, avatar, mapHand } = layout;
  expect(result.top).toBeGreaterThanOrEqual(roll.bottom);
  expect(result.left + result.width / 2).toBeCloseTo(
    roll.left + roll.width / 2,
    0,
  );
  expect(result.left).toBeGreaterThanOrEqual(Math.max(0, hud.left));
  expect(result.right).toBeLessThanOrEqual(Math.min(width, hud.right));
  expect(result.bottom).toBeLessThanOrEqual(Math.min(height, hud.bottom));
  expect(menu.left - avatar.right).toBeGreaterThanOrEqual(8);
  expect(area.left - menu.right).toBeGreaterThanOrEqual(8);
  expect(result.left - menu.right).toBeGreaterThanOrEqual(8);
  expect(layout.diceFit).toBe(true);
  expect(layout.totalFits).toBe(true);
  expect(layout.menuFits).toBe(true);
  expect(map.bottom).toBeLessThanOrEqual(hud.top);
  expect(area.top).toBeGreaterThanOrEqual(hud.top);
  expect(area.bottom).toBeLessThanOrEqual(hud.bottom);
  expect(mapHand.left).toBeGreaterThanOrEqual(area.left);
  expect(mapHand.right).toBeLessThanOrEqual(roll.left);
  expect(mapHand.top).toBeLessThan(roll.bottom);
  expect(mapHand.bottom).toBeGreaterThan(roll.top);
  expect(hud.height).toBeLessThanOrEqual(210);
  expect(hud.bottom).toBeLessThanOrEqual(height);
  return layout;
}

for (const [width, height] of [
  [390, 844],
  [360, 780],
  [375, 812],
  [412, 915],
  [360, 900],
]) {
  const size = `${width}x${height}`;
  const captureMobile = height === 844 || height === 780;
  test.describe(`${width}×${height} 直向骰子`, () => {
    test.use({ viewport: { width, height } });

    test("空狀態與主角擲骰的結果都在骰子正下方", async ({ page }) => {
      await loadBoard(page);
      await expect(page.locator(".dice")).toBeEmpty();
      const total = page.locator("#dice-total");
      await expect(total).toBeEmpty();
      const empty = await portraitLayout(page);
      if (captureMobile) await capture(page, `${size}-empty`);

      await rollToCard(page, "共 2 點");
      await expect(page.locator(".dice span")).toHaveText(["1", "1"]);
      const rolled = await portraitLayout(page);
      expect(rolled.roll).toEqual(empty.roll);
      expect(rolled.hud).toEqual(empty.hud);
      expect(rolled.map).toEqual(empty.map);
      if (captureMobile) await capture(page, `${size}-player`);

      // Exercise alternate junior-board labels in the shared result markup.
      await total.evaluate((node) => {
        node.textContent = "共 12 點・迷途使：走 1 步";
      });
      await portraitLayout(page);
      await page.locator(".dice").evaluate((node) => node.replaceChildren());
      await total.evaluate((node) => {
        node.textContent = "指定 12 步";
      });
      await portraitLayout(page);
    });

    if (captureMobile) {
      test("影擲骰的點數完整顯示在骰子正下方", async ({ page }) => {
        await loadBoard(page, true);
        await rollToCard(page, "影擲出 2 點");
        await expect(page.locator(".dice span")).toHaveText(["1", "1"]);
        await portraitLayout(page);
        await capture(page, `${size}-shadow`);
      });
    }
  });
}
