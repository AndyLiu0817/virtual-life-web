import { experiencedCity } from "./tutorial-fixtures";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { chenxiStory } from "../../src/data/chenxi-story";
import { gearStock } from "../../src/game/chenxi-shop";
import { createSave, type Save } from "../../src/game/saves";

import { clueCgRequests } from "./father-clue-fixtures";
import { dismissQuestBoard } from "./polish-fixtures";

const slot = "virtual-life-web:v3:slot:0";
const base = experiencedCity({
  ...createSave({
    name: "蔡伯",
    gender: "girl",
    birthday: { month: 3, day: 14 },
    bloodType: "A",
  }),
  cash: 70000,
});
const ready: Save = {
  ...base,
  turn: 14,
  chenxi: {
    ...base.chenxi,
    introSeen: true,
    beast: { id: "b1", species: "shuoxin", level: 1, xp: 0 },
    story: { ...base.chenxi.story, shadowIntroSeen: true, awakened: true },
  },
};

const recovery = [
  ["便當", "lunchbox"],
  ["牛肉麵", "beefnoodle"],
  ["提神飲料", "energyDrink"],
] as const;
const icons = ".chenxi-gear-icon";
const scriptPortrait = ".chenxi-script-portrait";
const visiblePortrait = `${scriptPortrait}[data-visible=true]`;

async function load(page: Page) {
  await page.addInitScript(
    ({ slot, ready }) => {
      if (!localStorage.getItem(slot))
        localStorage.setItem(slot, JSON.stringify(ready));
      Math.random = () => 0;
    },
    { slot, ready },
  );
  await page.goto("/?debug=chenxi");
  await page.getByRole("button", { name: "繼續遊戲" }).click();
  await page.locator("#use-0").click();
  await expect
    .poll(() => page.evaluate(() => "__chenxiJump" in window))
    .toBe(true);
}

async function jump(page: Page, tile: number) {
  await expect(page.locator("#roll")).toBeEnabled();
  await page.evaluate((tile) => {
    const debug = window as unknown as {
      __chenxiJump(tile: number): Promise<void>;
    };
    void debug.__chenxiJump(tile);
  }, tile);
}

async function expectImage(
  image: Locator,
  path: RegExp,
  size: readonly [width: number, height: number],
) {
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute("src", path);
  await expect
    .poll(() =>
      image.evaluate((img: HTMLImageElement) => [
        img.naturalWidth,
        img.naturalHeight,
      ]),
    )
    .toEqual(size);
}

async function expectNoOverflow(dialog: Locator) {
  await expect
    .poll(() =>
      dialog.evaluate((el) =>
        [
          document.documentElement,
          el,
          ...el.querySelectorAll(".chenxi-a-stock, article, button"),
        ]
          .filter((node) => node.scrollWidth - node.clientWidth > 1)
          .map((node) => node.className || node.tagName),
      ),
    )
    .toEqual([]);
}

function recoveryRows(dialog: Locator) {
  return dialog.locator("article").filter({ hasText: /便當|牛肉麵|提神飲料/ });
}

async function expectRecoveryIcons(dialog: Locator) {
  const rows = recoveryRows(dialog);
  await expect(rows).toHaveCount(3);
  for (const [name, id] of recovery) {
    const row = rows.filter({ hasText: name });
    const image = row.locator(icons);
    await expectImage(
      image,
      new RegExp(`/gear-icons/${id}\\.webp$`),
      [256, 256],
    );
    await expect
      .poll(() =>
        row.evaluate((el) => {
          const icon = el
            .querySelector(".chenxi-gear-icon")!
            .getBoundingClientRect();
          const text = el.querySelector("strong")!.getBoundingClientRect();
          return {
            width: icon.width,
            height: icon.height,
            leftOfName: icon.right <= text.left,
          };
        }),
      )
      .toEqual({ width: 48, height: 48, leftOfName: true });
  }
}

async function openShop(page: Page) {
  await jump(page, 15);
  const shop = page.getByRole("dialog", { name: "晨曦道具店" });
  await expect(shop).toBeVisible();
  return shop;
}

async function buyEquipment(shop: Locator) {
  await shop.getByRole("button", { name: "裝備", exact: true }).click();
  for (const name of ["武器", "防具", "爪套", "護甲", "羽鈴"]) {
    await shop
      .locator("article")
      .filter({ has: shop.page().getByText(`${name} Lv1`, { exact: true }) })
      .getByRole("button", { name: "購買", exact: true })
      .click();
  }
}

async function openBag(page: Page, shop: Locator) {
  await shop.getByRole("button", { name: "離開" }).click();
  await expect(page.locator("#roll")).toBeEnabled();
  await page.locator("[aria-controls=hud-menu]:visible").first().click();
  await page.getByRole("button", { name: "道具", exact: true }).click();
  return page.getByRole("dialog", { name: "背包" });
}

async function expectTextOnly(rows: Locator, parentSelector: string) {
  await expect(rows.locator(icons)).toHaveCount(0);
  await expect(rows.locator(".has-icon")).toHaveCount(0);
  for (const row of await rows.all()) {
    await expect(row).not.toHaveClass(/\bhas-icon\b/);
    await expect(row.locator("strong")).toBeVisible();
    await expect
      .poll(() =>
        row.evaluate((el, selector) => {
          const parent = selector ? el.querySelector(selector)! : el;
          const name = parent.querySelector("strong")!.getBoundingClientRect();
          const padding = parseFloat(getComputedStyle(parent).paddingLeft);
          return Math.abs(
            name.left -
              parent.getBoundingClientRect().left -
              padding -
              parent.clientLeft,
          );
        }, parentSelector),
      )
      .toBeLessThan(1);
  }
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 360, height: 780 },
  { width: 1280, height: 800 },
]) {
  const size = `${viewport.width}x${viewport.height}`;
  test.describe(size, () => {
    test.use({
      viewport,
      hasTouch: viewport.width < viewport.height,
      reducedMotion: "reduce",
    });

    async function capture(dialog: Locator, name: string) {
      await expectNoOverflow(dialog);
      const folder = process.env.CHENXI_NPC_ITEM_SCREENSHOTS;
      if (folder) {
        await dialog.page().screenshot({
          path: `${folder}/${name}-${size}.png`,
          animations: "disabled",
        });
      }
    }

    for (const missing of [false, true]) {
      test(
        missing
          ? "NPC 圖片 404 時對話仍可讀及推進"
          : "三位 NPC 在左、主角在右，旁白保留目前角色",
        async ({ page }) => {
          const errors: Error[] = [];
          const failed = new Set<string>();
          page.on("pageerror", (error) => errors.push(error));
          await page.route(clueCgRequests, (route) =>
            route.fulfill({ status: 404 }),
          );
          if (missing) {
            await page.route(
              "**/npc-art/{caibo,laolin,ayuan}.webp",
              (route) => {
                failed.add(
                  new URL(route.request().url()).pathname.split("/").pop()!,
                );
                return route.fulfill({ status: 404 });
              },
            );
          }
          await load(page);
          const dialog = page.locator(".chenxi-script[open]");
          const next = dialog.locator(".chenxi-script-next");
          const text = dialog.locator(".chenxi-script-text");
          const speaker = dialog.locator(".chenxi-script-speaker");
          const skip = dialog.getByRole("button", {
            name: "跳過",
            exact: true,
          });
          const hero = /\/love-art\/hero-girl\.webp$/;

          async function checkPortrait(name: string, id: string, line: string) {
            await expect(speaker).toHaveText(name);
            await expect(text).toContainText(line);
            if (missing) {
              await expect.poll(() => failed.has(`${id}.webp`)).toBe(true);
              await expect(dialog.locator(scriptPortrait)).toHaveCount(0);
              return;
            }
            await expect(dialog.locator(scriptPortrait)).toHaveCount(1);
            await expect(dialog.locator(visiblePortrait)).toHaveAttribute(
              "data-side",
              "left",
            );
            await expectImage(
              dialog.locator(visiblePortrait),
              new RegExp(`/npc-art/${id}\\.webp$`),
              [720, 1280],
            );
            await next.click({ trial: true });
            await skip.click({ trial: true });
          }

          await jump(page, chenxiStory.tiles[0]);
          await expect(dialog).toHaveAttribute("data-scene", "clue1");
          await expect(dialog).not.toHaveAttribute("data-cg", "true");
          await expect(text).toContainText("蔡伯像是算準你會來");
          await expect(dialog.locator(visiblePortrait)).toHaveAttribute(
            "data-side",
            "right",
          );
          await expect(dialog.locator(visiblePortrait)).toHaveAttribute(
            "src",
            hero,
          );
          await next.click();
          await checkPortrait("蔡伯", "caibo", "今天不是來學打架的");
          if (!missing) await capture(dialog, "01-caibo");

          await skip.click();
          await dismissQuestBoard(page);
          await expect(dialog).toHaveAttribute("data-scene", "visit");
          await next.click();
          await checkPortrait("老林", "laolin", "長大了。眉眼像你爸");
          if (!missing) await capture(dialog, "02-laolin");
          await skip.click();
          await dismissQuestBoard(page);
          await expect
            .poll(() =>
              page.evaluate(
                (slot) => JSON.parse(localStorage.getItem(slot)!).chenxi.clues,
                slot,
              ),
            )
            .toBe(1);

          await jump(page, chenxiStory.tiles[1]);
          await expect(dialog).toHaveAttribute("data-scene", "clue2");
          await expect(dialog).not.toHaveAttribute("data-cg", "true");
          await next.click();
          await expect(text).toContainText("蔡伯給你的地址");
          await expect(dialog.locator(visiblePortrait)).toHaveAttribute(
            "src",
            hero,
          );
          await next.click();
          await checkPortrait("阿源伯", "ayuan", "你是明誠的孩子");
          if (!missing) await capture(dialog, "03-ayuan");
          for (let i = 0; i < 3; i++) await next.click();
          await expect(speaker).toHaveText("蔡伯");
          await expect(text).toContainText("五歲那年那一晚");
          await expect(dialog.locator(visiblePortrait)).toHaveAttribute(
            "src",
            hero,
          );
          if (!missing) await capture(dialog, "04-after-npc");
          await next.click();
          await checkPortrait("阿源伯", "ayuan", "在港口做貨櫃調度");
          if (!missing) {
            for (let i = 0; i < 10; i++) await next.click();
            await expect(text).toContainText("阿源伯停下來");
            await expectImage(
              dialog.locator(visiblePortrait),
              /\/npc-art\/ayuan\.webp$/,
              [720, 1280],
            );
          }
          await skip.click();
          await dismissQuestBoard(page);
          await expect(dialog).toHaveCount(0);
          expect(errors).toEqual([]);
        },
      );
    }

    test("店員、回復道具、裝備與背包版面", async ({ page }) => {
      await load(page);
      const shop = await openShop(page);
      const clerk = shop.locator(".chenxi-shop-clerk");
      await expectImage(clerk, /\/npc-art\/shop-clerk\.webp$/, [256, 492]);
      await expect(clerk).toHaveAttribute("aria-hidden", "true");
      await expect
        .poll(() =>
          clerk.evaluate((el) => {
            const portrait = el.getBoundingClientRect();
            const header = el.closest("header")!;
            const title = header.querySelector("h2")!.getBoundingClientRect();
            const others = header
              .closest("dialog")!
              .querySelectorAll(
                "header h2, header p, header button, nav button, .chenxi-a-stock",
              );
            return {
              height: portrait.height,
              leftOfTitle: portrait.right <= title.left,
              overlaps: Array.from(others).some((other) => {
                const box = other.getBoundingClientRect();
                return (
                  portrait.left < box.right &&
                  portrait.right > box.left &&
                  portrait.top < box.bottom &&
                  portrait.bottom > box.top
                );
              }),
            };
          }),
        )
        .toEqual({
          height: size === "360x780" ? 60 : size === "390x844" ? 80 : 104,
          leftOfTitle: true,
          overlaps: false,
        });
      await expectRecoveryIcons(shop);
      await expect(shop.locator(icons)).toHaveCount(3);
      await capture(shop, "05-shop-recovery");

      await shop.getByRole("button", { name: "裝備", exact: true }).click();
      await expect(shop.locator(icons)).toHaveCount(gearStock.length);
      await expectImage(
        shop.locator(icons).first(),
        /\/gear-icons\/weapon-1\.webp$/,
        [256, 256],
      );
      await capture(shop, "06-shop-gear");

      await shop.getByRole("button", { name: "戰鬥卡", exact: true }).click();
      await expect(shop.locator("article").first()).toBeVisible();
      await expect(shop.locator(icons)).toHaveCount(0);
      await buyEquipment(shop);
      await shop.locator("header [data-sell]").click();
      await expect(shop.locator(icons)).toHaveCount(3);
      await expect
        .poll(() =>
          shop
            .locator(icons)
            .evaluateAll((images: HTMLImageElement[]) =>
              images.every((image) => image.naturalWidth > 0),
            ),
        )
        .toBe(true);
      await capture(shop, "07-shop-sell");

      const bag = await openBag(page, shop);
      await expectRecoveryIcons(bag);
      await expect(bag.locator(icons)).toHaveCount(8);
      await capture(bag, "08-bag-recovery");
    });

    test("回復圖示、裝備圖示與店員 404 時回到純文字版面", async ({ page }) => {
      const failed = new Set<string>();
      await page.route("**/gear-icons/*.webp", (route) => {
        failed.add(route.request().url());
        return route.fulfill({ status: 404 });
      });
      await page.route("**/npc-art/shop-clerk.webp", (route) => {
        failed.add(route.request().url());
        return route.fulfill({ status: 404 });
      });
      await load(page);
      const shop = await openShop(page);
      await expect.poll(() => failed.size).toBe(4);
      await expect(shop.locator(".chenxi-shop-clerk")).toHaveCount(0);
      await expect(
        shop.getByRole("heading", { name: "晨曦道具店" }),
      ).toBeVisible();
      await expect(shop.locator(".chenxi-a-cash")).toBeVisible();
      await shop.locator("header [data-sell]").click({ trial: true });
      await expect(recoveryRows(shop)).toHaveCount(3);
      await expectTextOnly(recoveryRows(shop), ".chenxi-a-product");
      await expectNoOverflow(shop);

      await buyEquipment(shop);
      const bag = await openBag(page, shop);
      await expect(recoveryRows(bag)).toHaveCount(3);
      await expectTextOnly(recoveryRows(bag), "");
      const gearRows = bag.locator("article").filter({ hasText: /Lv1/ });
      await expect(gearRows).toHaveCount(5);
      await expectTextOnly(gearRows, "");
      await expectNoOverflow(bag);
    });
  });
}
