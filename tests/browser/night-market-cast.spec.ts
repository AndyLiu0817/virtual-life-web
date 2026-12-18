import { expect, test, type Locator, type Page } from "@playwright/test";
import { ready, script, slot } from "./chenxi-story-fixtures";

const unawakened = {
  ...ready,
  turn: 4,
  chenxi: {
    ...ready.chenxi,
    beast: null,
    story: { ...ready.chenxi.story, awakened: false, gangChoice: null },
  },
};

const vendor = "vendor";
const gangA = "gang_a";
const gangB = "gang_b";
const caibo = "caibo";
const hero = "hero-girl";

async function expectCast(scene: Locator, guests: string[], speaking?: string) {
  const portraits = scene.locator(".chenxi-script-market-portrait");
  const expected = [...guests, hero];
  await expect(portraits).toHaveCount(expected.length);
  const dialogue = await scene.locator(".chenxi-script-next").boundingBox();
  const stage = await scene.boundingBox();
  if (!dialogue || !stage) throw new Error("劇情或對話框未顯示");

  let previousRight = stage.x;
  for (const [index, id] of expected.entries()) {
    const image = portraits.nth(index);
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute("src", new RegExp(`/${id}\\.webp$`));
    await expect(image).toHaveCSS(
      "filter",
      !speaking || id === speaking ? "none" : "brightness(0.55) saturate(0.8)",
    );
    await image.evaluate((img: HTMLImageElement) => img.decode());
    const box = await image.boundingBox();
    if (!box) throw new Error(`立繪未顯示 ${id}`);
    const gap = index === 0 ? 0 : 4;
    expect(box.x, id).toBeGreaterThanOrEqual(previousRight + gap);
    expect(box.x + box.width, id).toBeLessThanOrEqual(stage.x + stage.width);
    expect(box.y, id).toBeGreaterThanOrEqual(stage.y);
    expect(box.y + box.height, id).toBeLessThan(dialogue.y);
    await expect(image).toHaveCSS("object-fit", "contain");
    previousRight = box.x + box.width;
  }

  const heroBox = await portraits.last().boundingBox();
  expect(heroBox!.x).toBeGreaterThan(stage.x + stage.width / 2);
  if (guests.includes(caibo)) {
    const caiboBox = await portraits.nth(guests.indexOf(caibo)).boundingBox();
    expect(caiboBox!.x + caiboBox!.width).toBeLessThan(heroBox!.x);
  }
}

async function capture(page: Page, moment: string) {
  const dir = process.env.NIGHT_MARKET_SCREENSHOTS;
  const { width, height } = page.viewportSize()!;
  if (!dir || width === 360 || test.info().repeatEachIndex) return;
  await page.screenshot({
    path: `${dir}/${width}x${height}-${moment}.jpg`,
    type: "jpeg",
    quality: 90,
    animations: "disabled",
  });
}

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
  { width: 360, height: 780 },
]) {
  test.describe(`夜市覺醒 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    test("依劇情進出場，按說話者打光，立繪完整並排", async ({ page }) => {
      await page.addInitScript(
        ({ slot, save }) => localStorage.setItem(slot, JSON.stringify(save)),
        { slot, save: unawakened },
      );
      await page.goto("/");
      await page.getByRole("button", { name: "繼續遊戲", exact: true }).click();
      await page.locator("#use-0").click();

      const scene = script(page);
      const speaker = scene.locator(".chenxi-script-speaker");
      const copy = scene.locator(".chenxi-script-text");
      const next = scene.locator(".chenxi-script-next");
      async function advance(count = 1) {
        await next.evaluate((button: HTMLButtonElement, count) => {
          for (let index = 0; index < count; index++) button.click();
        }, count);
      }

      await expect(scene).toHaveAttribute("data-scene", "awaken-market");
      await expect(copy).toContainText("星光夜市的人很多");
      await expectCast(scene, []);

      await advance(2);
      await expect(speaker).toHaveText("攤販");
      await expectCast(scene, [vendor], vendor);
      await capture(page, "awaken-market-vendor");

      await advance();
      await expect(speaker).toHaveText("黑幫手下甲");
      await expectCast(scene, [vendor, gangA], gangA);
      await capture(page, "awaken-market-gang-a");

      const marketGuests = [vendor, gangA, gangB];
      await advance();
      await expect(speaker).toHaveText("黑幫手下乙");
      await expectCast(scene, marketGuests, gangB);

      await advance();
      await expect(speaker).toBeHidden();
      await expect(copy).toContainText("兩個男人把攤架踢歪");
      await expectCast(scene, marketGuests);

      await advance(2);
      await expect(speaker).toHaveText("林小晴");
      await expectCast(scene, marketGuests, hero);
      await capture(page, "awaken-market-hero");

      await advance(16);
      await expect(copy).toContainText("正等你叫它的名字");
      await expectCast(scene, marketGuests);
      await advance();

      const picker = page.getByRole("dialog", { name: "選擇你的靈獸" });
      await picker.getByRole("button", { name: /^爍芯/ }).click();
      await expect(scene).toHaveAttribute("data-scene", "awaken-beast");
      await expectCast(scene, marketGuests);

      await advance(6);
      await expect(copy).toContainText("人群後面走出一個老頭");
      const fullCast = [...marketGuests, caibo];
      await expectCast(scene, fullCast);
      await capture(page, "awaken-beast-caibo-arrives");

      await advance();
      await expect(speaker).toHaveText("蔡伯");
      await expectCast(scene, fullCast, caibo);

      await advance();
      await expect(copy).toContainText("跪倒在地");
      await expectCast(scene, fullCast);

      await advance(8);
      await expect(copy).toContainText("站著一個黑衣服的人");
      await expectCast(scene, [caibo]);

      await advance(2);
      await expect(speaker).toHaveText("影");
      await expectCast(scene, [caibo], "shadow");

      await advance(2);
      await expect(scene).toHaveAttribute("data-scene", "awaken-bookstore");
      await expect(scene.locator(".chenxi-script-market-cast")).toHaveCount(0);
      const portrait = scene.locator(".chenxi-script-portrait");
      await expect(portrait).toHaveCount(1);
      await expect(portrait).toHaveAttribute("src", /\/hero-girl\.webp$/);
      await advance(2);
      await expect(portrait).toHaveCount(1);
      await expect(portrait).toHaveAttribute("src", /\/caibo\.webp$/);
    });
  });
}
