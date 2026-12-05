import { expect, test, type Page } from "@playwright/test";

const viewports = [
  { width: 390, height: 844 },
  { width: 360, height: 780 },
  { width: 1280, height: 720 },
  { width: 1280, height: 800 },
];

async function openBattle(
  page: Page,
  gender: "boy" | "girl",
  fallback: boolean,
) {
  await page.goto("/");
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.evaluate(
    async ({ gender, fallback }) => {
      const saves = "/src/game/saves.ts";
      const rules = "/src/game/battle.ts";
      const view = "/src/battle-view.ts";
      const { createSave } = await import(saves);
      const { Battle, settleBattle } = await import(rules);
      const { playBattle } = await import(view);
      const save = createSave({
        name: gender === "boy" ? "小宇" : "小晴",
        gender,
        birthday: { month: 5, day: 13 },
        bloodType: "A",
      });
      save.chenxi.beast = { species: "shuoxin", level: 1, xp: 0 };
      save.chenxi.hand = ["power", "firstaid", "combo", "dodge"];
      const battle = new Battle(
        save,
        {
          name: fallback ? "黑幫手下甲" : "黑幫手下丙",
          level: 1,
          hp: 120,
          attack: 10,
          defense: 4,
          speed: 1,
        },
        () => 0.5,
      );
      void playBattle(document.body, battle, false, () =>
        settleBattle(battle, () => 0.5),
      );
      await Promise.all(
        Array.from(
          document.querySelectorAll<HTMLImageElement>(".battle-actor img"),
          (image) => image.decode(),
        ),
      );
    },
    { gender, fallback },
  );
}

async function checkClearance(page: Page) {
  const overlaps = await page.locator(".battle-stage").evaluate((stage) => {
    const hud = document.querySelector(".battle-hud")!.getBoundingClientRect();
    const hand = document
      .querySelector(".battle-hand")!
      .getBoundingClientRect();
    return [...stage.querySelectorAll<HTMLImageElement>("img")]
      .filter(
        (img) =>
          img.clientHeight && getComputedStyle(img).visibility === "visible",
      )
      .flatMap((img) => {
        const bounds = img.getBoundingClientRect();
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const { width, height } = canvas;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        const { data } = ctx.getImageData(0, 0, width, height);
        // Check painted pixels. The source canvases and idle crops have transparent margins.
        const flipped = !!img.closest(".battle-sprite-flipped");
        for (let i = 3; i < data.length; i += 4) {
          if (!data[i]) continue;
          const column = ((i - 3) / 4) % width;
          const x =
            bounds.left +
            ((flipped ? width - column - 1 : column) * bounds.width) / width;
          const y =
            bounds.top + (Math.floor(i / 4 / width) * bounds.height) / height;
          if (
            [hud, hand].some(
              (area) =>
                x >= area.left &&
                x < area.right &&
                y >= area.top &&
                y < area.bottom,
            )
          )
            return [img.getAttribute("src")];
        }
        return [];
      });
  });
  expect(overlaps).toEqual([]);
}

async function freezeImpact(page: Page) {
  await page.locator(".battle-stage").evaluate((stage) => {
    for (const animation of stage.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = 45;
    }
  });
}

async function capture(page: Page, gender: string, phase: string) {
  const directory = process.env.BATTLE_ANIM_SCREENSHOTS;
  if (!directory) return;
  const { width, height } = page.viewportSize()!;
  await page.screenshot({
    path: `${directory}/${gender}-${phase}-${width < height ? "portrait" : "landscape"}-${width}x${height}.jpg`,
    quality: 90,
  });
}

for (const viewport of viewports) {
  test.describe(`逐格戰鬥 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    for (const gender of ["boy", "girl"] as const) {
      test(`${gender} 普攻、靈獸助攻、還擊與待機`, async ({ page }) => {
        await openBattle(page, gender, false);
        const hero = page.locator(".battle-hero");
        const ally = page.locator(".battle-ally");
        const enemy = page.locator(".battle-opponent");
        const attack = page.getByRole("button", {
          name: "普通攻擊",
          exact: true,
        });
        await expect(hero.locator(".battle-hero-stand")).toBeVisible();
        await attack.evaluate((button) =>
          (button as HTMLButtonElement).click(),
        );
        await expect(attack).toBeDisabled();
        await expect(hero.locator('[data-frame="charge"]')).toBeVisible();
        await expect(enemy.locator(".battle-hit")).toHaveCount(0);
        if (viewport.width < viewport.height) await checkClearance(page);
        await capture(page, gender, "charge");

        await page.clock.runFor(290);
        await expect(hero.locator('[data-frame="attack"]')).toBeVisible();
        await expect(enemy.locator('[data-frame="hit"]')).toBeVisible();
        await expect(enemy.locator(".battle-hit")).toHaveText(/^−\d+$/);
        await expect(enemy.locator(".battle-sprite")).toHaveCSS(
          "animation-name",
          "battle-brighten",
        );
        await expect(hero).toHaveCSS("animation-name", "battle-lunge");
        await freezeImpact(page);
        if (viewport.width < viewport.height) await checkClearance(page);
        await capture(page, gender, "attack");

        await page.clock.runFor(360);
        await expect(hero.locator(".battle-hero-stand")).toBeVisible();
        await expect(ally.locator('[data-frame="charge"]')).toBeVisible();
        await page.clock.runFor(290);
        await expect(ally.locator('[data-frame="attack"]')).toBeVisible();
        await expect(enemy.locator(".battle-hit")).toHaveAttribute(
          "aria-label",
          /^爍芯・赫閃 −/,
        );
        if (viewport.width < viewport.height) await checkClearance(page);

        await page.clock.runFor(650);
        await expect(enemy.locator('[data-frame="attack"]')).toBeVisible();
        await expect(hero.locator('[data-frame="hit"]')).toBeVisible();
        await expect(hero.locator(".battle-hit")).toHaveText(/^−\d+$/);
        await freezeImpact(page);
        if (viewport.width < viewport.height) await checkClearance(page);
        await capture(page, gender, "hit");
        await page.clock.runFor(360);
        await expect(hero.locator(".battle-hero-stand")).toBeVisible();
        await expect(page.locator(".battle-hit")).toHaveCount(0);
        await expect(attack).toBeEnabled();
      });
    }

    test("減少動態時照常切圖，未收錄靈獸沿用立繪", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openBattle(page, "girl", true);
      const hero = page.locator(".battle-hero");
      const enemy = page.locator(".battle-opponent");
      const standing = await hero.boundingBox();
      await page
        .getByRole("button", { name: "普通攻擊", exact: true })
        .evaluate((button) => (button as HTMLButtonElement).click());
      await expect(hero.locator('[data-frame="charge"]')).toBeVisible();
      await page.clock.runFor(290);
      await expect(hero.locator('[data-frame="attack"]')).toBeVisible();
      await expect(enemy.locator(".battle-sprite-crop img")).toBeVisible();
      await expect(enemy.locator(".battle-hit")).toHaveText(/^−\d+$/);
      await expect(hero).toHaveCSS("transform", "none");
      await expect(enemy).toHaveCSS("animation-name", "none");
      expect(await hero.boundingBox()).toEqual(standing);
    });
  });
}

test("純增益不出招，閃避保持待機，連擊只蓄力一次", async ({ page }) => {
  await openBattle(page, "boy", true);
  const hero = page.locator(".battle-hero");
  const enemy = page.locator(".battle-opponent");
  const play = page.getByRole("button", { name: "出牌", exact: true });
  await page
    .getByRole("button", { name: /^閃避/ })
    .evaluate((button) => (button as HTMLButtonElement).click());
  await play.evaluate((button) => (button as HTMLButtonElement).click());

  // The first-round beast assist still happens, then the enemy misses.
  await expect(page.locator(".battle-ally")).toHaveAttribute(
    "data-pose",
    "charge",
  );
  await expect(hero.locator(".battle-hero-stand")).toBeVisible();
  await page.clock.runFor(940);
  await expect(enemy).toHaveAttribute("data-pose", "attack");
  await expect(hero.locator(".battle-hero-stand")).toBeVisible();
  await expect(page.locator(".battle-hit")).toHaveCount(0);
  await page.clock.runFor(360);

  await page
    .getByRole("button", { name: /^連擊/ })
    .evaluate((button) => (button as HTMLButtonElement).click());
  await play.evaluate((button) => (button as HTMLButtonElement).click());
  await expect(hero.locator('[data-frame="charge"]')).toBeVisible();
  await page.clock.runFor(290);
  await expect(enemy.locator(".battle-sprite-crop img")).toBeVisible();
  await expect(enemy.locator(".battle-sprite")).toHaveCSS(
    "animation-name",
    "battle-brighten",
  );
  await expect(enemy.locator(".battle-hit")).toHaveAttribute(
    "aria-label",
    /^連擊 −/,
  );
  await page.clock.runFor(135);
  await expect(hero.locator(".battle-hero-stand")).toBeVisible();
  await expect(enemy.locator(".battle-hit")).toHaveCount(0);
  await page.clock.runFor(45);
  await expect(hero.locator('[data-frame="attack"]')).toBeVisible();
  await expect(enemy.locator(".battle-hit")).toHaveAttribute(
    "aria-label",
    /^連擊 −/,
  );
});
