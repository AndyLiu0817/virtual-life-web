import { testBeast } from "../beast-fixtures";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { starters } from "../../src/data/beasts";
import { enterChenxi } from "../../src/game/chenxi";
import { gearStock } from "../../src/game/chenxi-shop";
import { createSave } from "../../src/game/saves";

const slot = "virtual-life-web:v3:slot:0";
const base = enterChenxi({
  ...createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
  cash: 70000,
});
const save = {
  ...base,
  chenxi: {
    ...base.chenxi,
    introSeen: true,
    beast: testBeast(starters[0]),
    party: [testBeast(starters[0])],
    beastSeq: 1,
  },
};
const gearIcons = ".chenxi-gear-icon";
const row = (dialog: Locator, name: string | RegExp) =>
  dialog.locator("article").filter({ has: dialog.page().getByText(name) });

async function openShop(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(
    ({ key, initial }) => {
      localStorage.setItem(key, JSON.stringify(initial));
      Math.random = () => 0;
    },
    { key: slot, initial: save },
  );
  await page.goto("/?debug=chenxi");
  await page.getByRole("button", { name: "繼續遊戲" }).click();
  await page.locator("#use-0").click();
  await expect(page.locator("#roll")).toBeEnabled();
  await page.evaluate(() => {
    const debug = window as Window & {
      __chenxiJump?: (tile: number) => Promise<void>;
    };
    void debug.__chenxiJump!(15);
  });
  const shop = page.getByRole("dialog", { name: "晨曦道具店" });
  await expect(shop).toBeVisible();
  return shop;
}

async function openBag(page: Page, shop: Locator) {
  await shop.getByRole("button", { name: "離開" }).click();
  await page.locator("[aria-controls=hud-menu]:visible").first().click();
  await page.getByRole("button", { name: "道具", exact: true }).click();
  return page.getByRole("dialog", { name: "背包" });
}

async function expectIcons(rows: Locator, count: number) {
  await expect(rows).toHaveCount(count);
  await expect(rows.locator(gearIcons)).toHaveCount(count);
  await expect
    .poll(() =>
      rows.evaluateAll((articles) =>
        articles.every((article) => {
          const icons =
            article.querySelectorAll<HTMLImageElement>(".chenxi-gear-icon");
          if (icons.length !== 1) return false;
          const [icon] = icons;
          const box = icon.getBoundingClientRect();
          const name = article.querySelector("strong")!.getBoundingClientRect();
          return (
            icon.complete &&
            icon.naturalWidth > 0 &&
            icon.getAttribute("alt") === "" &&
            box.width === 48 &&
            box.height === 48 &&
            box.right <= name.left
          );
        }),
      ),
    )
    .toBe(true);
}

for (const [orientation, viewport] of [
  ["portrait", { width: 390, height: 844 }],
  ["landscape", { width: 1280, height: 720 }],
] as const) {
  test.describe(`裝備圖示・${orientation}`, () => {
    test.use({ viewport, hasTouch: orientation === "portrait" });

    async function checkLayout(dialog: Locator, scene?: string) {
      await dialog.evaluate(() => document.fonts.ready.then(() => {}));
      const overflow = await dialog.evaluate((element) => {
        const nodes = [
          document.documentElement,
          element,
          ...element.querySelectorAll(
            ".chenxi-a-stock, article, strong, button",
          ),
        ];
        return nodes
          .filter((node) => node.scrollWidth - node.clientWidth > 1)
          .map((node) => node.className || node.tagName);
      });
      expect(overflow).toEqual([]);

      const folder = process.env.CHENXI_GEAR_SCREENSHOTS;
      if (folder && scene) {
        await dialog.page().screenshot({
          path: `${folder}/${scene}-${orientation}.png`,
          animations: "disabled",
        });
      }
    }

    test("購買、賣出、背包穿戴與卸下", async ({ page }) => {
      const shop = await openShop(page);
      await expectIcons(shop.locator("article"), 3);
      await expect(shop.locator(".has-icon")).toHaveCount(3);
      await shop.getByRole("button", { name: "戰鬥卡" }).click();
      await expect(shop.locator(gearIcons)).toHaveCount(0);
      await expect(shop.locator(".has-icon:not([data-card-id])")).toHaveCount(
        0,
      );
      await shop.getByRole("button", { name: "裝備" }).click();
      await expectIcons(shop.locator("article"), gearStock.length);
      for (const name of ["武器", "防具", "爪套", "護甲", "羽鈴"]) {
        const icon = row(shop, new RegExp(`^${name} Lv1$`)).locator(gearIcons);
        await expect(icon).toBeInViewport({ ratio: 1 });
      }
      await checkLayout(shop, "shop-equip");

      for (const name of [
        "武器 Lv1",
        "防具 Lv1",
        "爪套 Lv1",
        "護甲 Lv1",
        "羽鈴 Lv1",
      ]) {
        await row(shop, name).getByRole("button", { name: "購買" }).click();
      }
      await shop.locator("header [data-sell]").click();
      await expectIcons(shop.locator("article"), 3);
      await checkLayout(shop, "shop-sell");

      const bag = await openBag(page, shop);
      const gearRows = bag.locator("article").filter({ hasText: /Lv1/ });
      await expectIcons(gearRows, 5);
      await expect(bag.locator(gearIcons)).toHaveCount(8);
      if (orientation === "portrait") {
        await bag
          .getByRole("heading", { name: "主角裝備" })
          .evaluate((heading) => heading.scrollIntoView({ block: "start" }));
      }
      await checkLayout(bag, "bag");
      await row(bag, "武器 Lv1").getByRole("button", { name: "卸下" }).click();
      for (const name of ["武器 Lv1", "爪套 Lv1"]) {
        const gear = row(bag, name);
        await gear.getByRole("button", { name: "裝備", exact: true }).click();
        await gear.getByRole("button", { name: "卸下", exact: true }).click();
        await expect(
          gear.getByRole("button", { name: "裝備", exact: true }),
        ).toBeEnabled();
        await expectIcons(gear, 1);
      }
      await checkLayout(bag);
    });

    test("圖檔回傳 404 時恢復單欄文字與可用按鈕", async ({ page }) => {
      const failedUrls = new Set<string>();
      await page.route("**/gear-icons/*.webp", (route) => {
        failedUrls.add(route.request().url());
        return route.fulfill({ status: 404 });
      });

      const shop = await openShop(page);
      await expect.poll(() => failedUrls.size).toBe(3);
      await shop.getByRole("button", { name: "裝備" }).click();
      await expect(shop.locator("article")).toHaveCount(gearStock.length);
      await expect.poll(() => failedUrls.size).toBe(gearStock.length + 3);
      await expect(shop.locator(gearIcons)).toHaveCount(0);
      await expect(shop.locator(".has-icon")).toHaveCount(0);
      const weapon = row(shop, "武器 Lv1");
      const product = weapon.locator(".chenxi-a-product");
      await expect(product).toContainText("主角攻擊");
      await expect(product.locator("strong")).toBeVisible();
      expect(
        await product.evaluate(
          (el) =>
            el.querySelector("strong")!.getBoundingClientRect().left -
            el.getBoundingClientRect().left,
        ),
      ).toBe(0);
      await checkLayout(shop, "fallback");

      await weapon.getByRole("button", { name: "購買" }).click();
      await expect(weapon).toContainText("持有 1");
      const claw = row(shop, "爪套 Lv1");
      await claw.getByRole("button", { name: "購買" }).click();
      await shop.locator("header [data-sell]").click();
      await expect(claw).toBeVisible();
      await expect(shop.locator(gearIcons)).toHaveCount(0);
      await expect(shop.locator(".has-icon")).toHaveCount(0);
      await checkLayout(shop);
      await claw.getByRole("button", { name: "賣出" }).click();
      await expect(claw).toHaveCount(0);

      const bag = await openBag(page, shop);
      const bagWeapon = row(bag, "武器 Lv1");
      await expect(bagWeapon.locator("strong")).toBeVisible();
      await expect(bag.locator(gearIcons)).toHaveCount(0);
      await expect(bag.locator(".has-icon")).toHaveCount(0);
      await bagWeapon.getByRole("button", { name: "卸下" }).click();
      await expect(
        bagWeapon.getByRole("button", { name: "裝備", exact: true }),
      ).toBeEnabled();
      await checkLayout(bag);
    });
  });
}
