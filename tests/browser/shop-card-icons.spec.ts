import { expect, test, type Locator, type Page } from "@playwright/test";
import { battleCards, cardIds, type CardId } from "../../src/data/battle-cards";
import { buyPrice, drawShopCards } from "../../src/game/chenxi-shop";
import { bossFixture } from "../boss-fixtures";
import {
  jumpPolishTile,
  loadPolishSave,
  polishViewports,
} from "./polish-fixtures";

const elementFiles = {
  火: "fire",
  水: "water",
  木: "wood",
  土: "earth",
  雷: "thunder",
};

async function openShopCards(page: Page) {
  await jumpPolishTile(page, 15);
  const dialog = page.getByRole("dialog", { name: "晨曦道具店" });
  await dialog.getByRole("button", { name: "戰鬥卡", exact: true }).click();
  return dialog;
}

async function openCollection(page: Page) {
  await page.locator("#battle-hand").click();
  return page.getByRole("dialog", { name: "戰鬥卡匣", exact: true });
}

async function expectCardRows(rows: Locator, ids: readonly CardId[]) {
  await expect(rows).toHaveCount(ids.length);
  await Promise.all(
    ids.map(async (id, index) => {
      const row = rows.nth(index);
      const { description, element, name, grade } = battleCards[id];
      await expect(row).toHaveAttribute("data-card-id", id);
      await expect(row.locator("strong")).toHaveText(
        `${name}・${element}${grade}`,
      );
      await expect(row.getByText(description, { exact: true })).toBeVisible();

      const art = row.locator("img.battle-card-art");
      const badge = row.locator("img.battle-card-element");
      for (const [image, suffix] of [
        [art, `/battle-cards/${id}.webp`],
        [badge, `/elements/${elementFiles[element]}.webp`],
      ] as const) {
        const path = await image.evaluate(
          (node: HTMLImageElement) => new URL(node.src).pathname,
        );
        expect(path.endsWith(suffix), path).toBe(true);
      }
    }),
  );
  await expect(rows.locator("img")).toHaveCount(ids.length * 2);
  await expect
    .poll(() =>
      rows
        .locator("img")
        .evaluateAll((images: HTMLImageElement[]) =>
          images.every((image) => image.complete && image.naturalWidth > 0),
        ),
    )
    .toBe(true);

  await rows.page().evaluate(() => document.fonts.ready.then(() => {}));
  const overlapping = await rows.evaluateAll((nodes) =>
    nodes.flatMap((row) => {
      const artwork = row
        .querySelector(".battle-card-thumbnail")!
        .getBoundingClientRect();
      const badge = row
        .querySelector(".battle-card-element")!
        .getBoundingClientRect();
      const overlaps = [
        ...row.querySelectorAll<HTMLElement>(
          ":scope > strong, :scope > span:not(.battle-card-thumbnail)",
        ),
      ].some((text) => {
        const range = document.createRange();
        range.selectNodeContents(text);
        const bounds = text.getBoundingClientRect();
        return [...range.getClientRects()].some(
          (line) =>
            line.left < artwork.right ||
            line.right > bounds.right + 0.5 ||
            line.top < bounds.top - 1 ||
            line.bottom > bounds.bottom + 1,
        );
      });
      const badgeAtTopLeft =
        badge.width > 0 &&
        badge.left >= artwork.left &&
        badge.left - artwork.left <= 3 &&
        badge.top >= artwork.top &&
        badge.top - artwork.top <= 3;
      return overlaps || !badgeAtTopLeft
        ? [row.getAttribute("data-card-id")]
        : [];
    }),
  );
  expect(overlapping).toEqual([]);
}

async function expectNoHorizontalOverflow(containers: Locator) {
  const overflowing = await containers.evaluateAll((elements) =>
    [document.documentElement, ...elements]
      .filter((element) => element.scrollWidth > element.clientWidth)
      .map((element) => element.className || element.tagName),
  );
  expect(overflowing).toEqual([]);
}

for (const viewport of polishViewports) {
  const size = `${viewport.width}×${viewport.height}`;
  test.describe(size, () => {
    test.use({ viewport, hasTouch: viewport.width < 500 });

    test("晨曦道具店的卡片縮圖、折扣價與購買", async ({ page }) => {
      const random = 0.95;
      const ids = drawShopCards(() => random);
      expect(battleCards[ids[0]].grade).toBe("S");
      const save = bossFixture();
      save.cash = 20000;
      save.chenxi.job = "門市";
      save.chenxi.hand = [ids[0]];
      await loadPolishSave(page, save, { random });
      const dialog = await openShopCards(page);
      const stock = dialog.getByRole("region", { name: "商品清單" });
      await expect(stock.locator("article")).toHaveCount(ids.length);
      await expectCardRows(stock.locator("article .chenxi-a-product"), ids);
      await expectNoHorizontalOverflow(
        dialog.or(stock).or(stock.locator("article")),
      );

      const row = stock.locator("article").first();
      const price = buyPrice(save.chenxi.job, { kind: "card", id: ids[0] });
      await expect(row.locator("s")).toBeVisible();
      await expect(row).toContainText(
        `折扣價 NT$${price?.toLocaleString("zh-TW")}・持有 1`,
      );
      await row.getByRole("button", { name: "購買", exact: true }).click();
      await expect(row).toContainText("持有 2");
      await expect(row.locator("img")).toHaveCount(2);
    });

    test("晨曦市 HUD 的持有卡牌清單顯示卡圖與徽章", async ({ page }) => {
      const save = bossFixture();
      save.chenxi.hand = [...cardIds, "power", "unknown-card"];
      await loadPolishSave(page, save);
      const dialog = await openCollection(page);
      const collection = dialog.locator("[data-box-list]");
      const rows = collection.locator("button");
      const sorted = await rows.evaluateAll((nodes) =>
        nodes.map((node) => (node as HTMLElement).dataset.cardId!),
      );
      expect([...sorted].sort()).toEqual([...cardIds, "power"].sort());
      await expectCardRows(rows, sorted as CardId[]);
      await expectNoHorizontalOverflow(
        dialog.or(collection).or(collection.locator("li")),
      );
    });
  });
}

test("商店與持有清單在卡圖或徽章載入失敗時顯示屬性圖形", async ({ page }) => {
  await page.route(
    (url) =>
      /\/(?:battle-cards\/critical|elements\/fire)\.webp$/.test(url.pathname),
    (route) =>
      route.request().resourceType() === "image"
        ? route.abort()
        : route.continue(),
  );
  const save = bossFixture();
  save.chenxi.hand = ["critical", "spark"];
  await loadPolishSave(page, save);
  const shop = await openShopCards(page);

  async function expectFallback(dialog: Locator) {
    for (const [id, artCount] of [
      ["critical", 0],
      ["spark", 1],
    ] as const) {
      const row = dialog.locator(`[data-card-id="${id}"]`);
      const thumbnail = row.locator(".battle-card-thumbnail");
      await expect(thumbnail).toBeVisible();
      await expect(thumbnail.locator(".battle-card-art")).toHaveCount(artCount);
      await expect(thumbnail.locator(".battle-card-element")).toHaveCount(0);
      expect(
        await thumbnail.evaluate(
          (node) => getComputedStyle(node, "::after").clipPath,
        ),
      ).toMatch(/^polygon/);
      await expect(row.locator("strong")).toContainText(battleCards[id].name);
    }
  }

  await expectFallback(shop);
  await shop.getByRole("button", { name: "離開" }).click();
  await expectFallback(await openCollection(page));
});
