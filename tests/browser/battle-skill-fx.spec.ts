import { expect, test, type Page } from "@playwright/test";

const viewports = [
  { width: 390, height: 844 },
  { width: 360, height: 780 },
  { width: 1280, height: 720 },
  { width: 1280, height: 800 },
];

type Fixture = {
  ally?: "shanleng" | "shuoxin";
  level?: number;
  enemy?: "wild" | "ink";
  enemyLevel?: number;
  missing?: boolean;
};

async function openBattle(page: Page, options: Fixture = {}) {
  const fixture = (url: URL) => url.pathname === "/__battle-skill-fx-test";
  await page.route(fixture, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html lang="zh-Hant-TW"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><body></body></html>',
    }),
  );
  await page.goto("/__battle-skill-fx-test");
  await page.unroute(fixture);
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.evaluate(async ({ ally, level, enemy, enemyLevel, missing }) => {
    const styles = "/src/style.css";
    await import(styles);
    // Seek these independently of the fake timers used by the round.
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      animation.pause();
      animation.currentTime = 0;
      return animation;
    };
    const saves = "/src/game/saves.ts";
    const rules = "/src/game/battle.ts";
    const view = "/src/battle-view.ts";
    const fx = "/src/battle-fx.ts";
    const { createSave } = await import(saves);
    const { Battle, settleBattle } = await import(rules);
    const { playBattle } = await import(view);
    const { battleFx } = await import(fx);
    const save = createSave({
      name: "小晴",
      gender: "girl",
      birthday: { month: 5, day: 13 },
      bloodType: "A",
    });
    if (ally) {
      save.chenxi.beast = { id: "b1", species: ally, level: level ?? 1, xp: 0 };
      save.chenxi.party = [save.chenxi.beast];
      save.chenxi.beastSeq = 1;
    }
    save.chenxi.hand = [
      "power",
      "firstaid",
      "allheal",
      "combo",
      "dodge",
      "berserk",
    ];
    const rank = enemyLevel === 20 ? 2 : enemyLevel === 10 ? 1 : 0;
    const battle = new Battle(
      save,
      {
        name:
          enemy === "ink"
            ? "影"
            : enemy === "wild"
              ? ["閃稜", "雷環", "霆冕"][rank]
              : "黑幫手下丙",
        ...(enemy ? { species: "shanleng" } : {}),
        level: enemyLevel ?? 1,
        hp: 240,
        attack: 10,
        defense: 4,
        speed: 1,
      },
      () => 0.5,
    );
    battle.collection.splice(save.chenxi.hand.length);
    void playBattle(document.body, battle, false, () =>
      settleBattle(battle, () => 0.5),
    );
    await Promise.all([
      ...Array.from(
        document.querySelectorAll<HTMLImageElement>(".battle-actor img"),
        (image) => image.decode(),
      ),
      ...(missing ? [] : [battleFx.preload()]),
    ]);
  }, options);
}

const layer = (page: Page) => page.locator(".battle-fx");
const plate = (page: Page) => page.locator(".battle-skill-plate");
const attack = (page: Page) => page.locator('[data-battle-action="play"]');
const stage = (page: Page) => page.locator(".battle-stage");

async function clickAttack(page: Page, names = [/^急救包/, /^全體回復/]) {
  for (const name of names)
    await page
      .getByRole("button", { name })
      .first()
      .evaluate((button: HTMLButtonElement) => button.click());
  await attack(page).evaluate((button: HTMLButtonElement) => button.click());
}

async function freezeImpact(page: Page, charge: number, strike?: number) {
  await stage(page).evaluate(
    (element, { charge, strike }) => {
      for (const animation of element.getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime =
          animation.id === "battle-fx-charge"
            ? charge
            : animation.id === "battle-fx-strike"
              ? (strike ?? 0)
              : (strike ?? 0);
      }
    },
    { charge, strike },
  );
}

async function capture(page: Page, name: string) {
  const dir = process.env.BATTLE_SKILL_FX_SCREENSHOTS;
  if (!dir) return;
  const { width, height } = page.viewportSize()!;
  await page.screenshot({
    path: `${dir}/${width}x${height}-${name}.jpg`,
    quality: 90,
  });
}

async function checkClearance(page: Page) {
  const conflicts = await plate(page).evaluate((element) => {
    const box = element.getBoundingClientRect();
    return [".battle-hud", ".battle-hand", ".battle-actions"].filter(
      (selector) => {
        const other = document.querySelector(selector)!.getBoundingClientRect();
        return (
          box.left < other.right &&
          box.right > other.left &&
          box.top < other.bottom &&
          box.bottom > other.top
        );
      },
    );
  });
  expect(conflicts).toEqual([]);
  await expect(layer(page)).toHaveCSS("pointer-events", "none");
  expect(
    await stage(page).locator(".battle-fx-sprite img").count(),
  ).toBeLessThanOrEqual(16);
}

async function checkPalette(page: Page, ink: boolean) {
  await expect(layer(page)).toHaveAttribute("data-ink", String(ink));
  const sources = await stage(page)
    .locator(".battle-fx-sprite img")
    .evaluateAll((images) =>
      images.map((image) => new URL((image as HTMLImageElement).src).pathname),
    );
  expect(sources.length).toBeGreaterThan(0);
  expect(sources.every((source) => source.endsWith("_ink.webp") === ink)).toBe(
    true,
  );
}

async function expectClear(page: Page) {
  await expect(layer(page)).toHaveCount(0);
  await expect(plate(page)).toHaveCount(0);
  await expect(
    stage(page).locator(".battle-fx-sprite, .battle-fx-tint"),
  ).toHaveCount(0);
}

for (const viewport of viewports) {
  test.describe(`技能特效 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    for (const level of [1, 10, 20]) {
      const rank = level === 20 ? 3 : level === 10 ? 2 : 1;
      test(`環雷第 ${rank} 段助攻`, async ({ page }) => {
        await openBattle(page, { ally: "shanleng", level });
        await clickAttack(page);
        await expectClear(page);
        await expect(attack(page)).toBeDisabled();
        await page.clock.runFor(650);
        await expect(layer(page)).toHaveCount(1);
        await expect(layer(page)).toHaveAttribute("data-side", "ally");
        await expect(layer(page)).toHaveAttribute("data-skill", "環雷");
        await expect(layer(page)).toHaveAttribute("data-stage", String(rank));
        await expect(layer(page)).toHaveAttribute("data-phase", "charge");
        await expect(plate(page)).toContainText("助攻");
        await expect(plate(page)).toContainText("環雷");
        if (rank === 3) {
          await freezeImpact(page, 265);
          await checkClearance(page);
          await capture(page, "ally-stage-3-charge");
        }
        await page.clock.runFor(290);
        await expect(layer(page)).toHaveAttribute("data-phase", "strike");
        await freezeImpact(page, 340, 50);
        for (const tag of ["ring", "node", "bolt"]) {
          const images = layer(page).locator(`[data-${tag}]`);
          await expect(images).toHaveCount(rank);
          for (const image of await images.all()) {
            await expect(image.locator("..")).not.toHaveCSS("opacity", "0");
          }
        }
        await checkClearance(page);
        await checkPalette(page, false);
        const hit = page.locator(".battle-opponent .battle-hit");
        await expect(hit).toBeVisible();
        await expect(hit).toHaveAttribute("aria-label", /・環雷 −\d+/);
        await capture(page, `ally-stage-${rank}-strike`);
        const bolt = layer(page).locator("[data-bolt]").first();
        for (const [time, variant] of [
          [50, 1],
          [60, 2],
          [115, 3],
        ]) {
          await freezeImpact(page, 290 + time, time);
          await expect(bolt).toHaveCSS(
            "content",
            new RegExp(`thunder_bolt_${variant}\.webp`),
          );
        }
        await page.clock.runFor(1010);
        await expectClear(page);
        await expect(
          page.locator(".battle-hand button:enabled").first(),
        ).toBeEnabled();
      });
    }

    for (const enemy of ["wild", "ink"] as const) {
      test(`${enemy} 對手先稜衝再環雷`, async ({ page }) => {
        const prefix = enemy === "ink" ? "影" : "霆冕";
        await openBattle(page, { enemy, enemyLevel: 20 });
        await clickAttack(page);
        await page.clock.runFor(650);
        await expect(layer(page)).toHaveAttribute("data-skill", "稜衝");
        await expect(layer(page)).toHaveAttribute("data-side", "opponent");
        await expect(layer(page)).toHaveAttribute("data-phase", "charge");
        await expect(layer(page).locator("[data-lance]")).toHaveCount(1);
        await expect(layer(page).locator("[data-glint]")).toHaveCount(1);
        await freezeImpact(page, 282);
        await checkClearance(page);
        await capture(page, `${enemy}-prism-charge`);
        const glint = await layer(page)
          .locator("[data-glint]")
          .evaluate((img: HTMLImageElement) => {
            const caster = document
              .querySelector(".battle-opponent")!
              .getBoundingClientRect();
            const pose = document
              .querySelector('.battle-opponent [data-frame="charge"]')!
              .getBoundingClientRect();
            const target = document
              .querySelector(".battle-hero-stand")!
              .getBoundingClientRect();
            const box = img.getBoundingClientRect();
            const matrix = new DOMMatrixReadOnly(
              getComputedStyle(img.parentElement!).transform,
            );
            const center = {
              x: box.left + box.width / 2,
              y: box.top + box.height / 2,
            };
            const direction = target.x > caster.x ? 1 : -1;
            return {
              // Remove the rotation from the bounding width while keeping the rendered scale.
              ratio:
                (img.offsetWidth * Math.hypot(matrix.a, matrix.b)) /
                caster.height,
              anchorError: Math.hypot(
                center.x - (pose.left + pose.width * (0.5 + direction * 0.34)),
                center.y - (pose.top + pose.height * 0.4),
              ),
              coversTargetHead:
                box.left < target.right &&
                box.right > target.left &&
                box.top < target.top + target.height * 0.3 &&
                box.bottom > target.top,
            };
          });
        expect(glint.ratio).toBeGreaterThanOrEqual(0.312 * 0.95);
        expect(glint.ratio).toBeLessThanOrEqual(0.312 * 1.05);
        expect(glint.anchorError).toBeLessThan(2);
        expect(glint.coversTargetHead).toBe(false);
        await page.clock.runFor(290);
        await expect(layer(page)).toHaveAttribute("data-phase", "strike");
        await freezeImpact(page, 300, 10);
        await capture(page, `${enemy}-prism-travel`);
        await freezeImpact(page, 325, 35);
        await capture(page, `${enemy}-prism-tip`);
        await freezeImpact(page, 345, 55);
        await expect(stage(page).locator("[data-burst]")).toHaveCount(3);
        await expect(
          layer(page).locator("[data-ring], [data-bolt], .battle-fx-tint"),
        ).toHaveCount(0);
        expect(
          await stage(page).evaluate((el) => el.getAnimations().length),
        ).toBe(0);
        await checkPalette(page, enemy === "ink");
        const hit = page.locator(".battle-hero .battle-hit");
        await expect(hit).toBeVisible();
        await expect(hit).toHaveAttribute(
          "aria-label",
          new RegExp(`^${prefix}・稜衝 −`),
        );
        await capture(page, `${enemy}-prism-impact`);
        await page.clock.runFor(360);
        await expectClear(page);

        await clickAttack(page, [/^力量加倍/, /^狂化/]);
        await page.clock.runFor(940);
        await expect(layer(page)).toHaveAttribute("data-skill", "環雷");
        await expect(layer(page)).toHaveAttribute("data-phase", "strike");
        await freezeImpact(page, 340, 50);
        await checkPalette(page, enemy === "ink");
        await checkClearance(page);
        await expect(hit).toHaveAttribute(
          "aria-label",
          new RegExp(`^${prefix}・環雷 −`),
        );
        await expect(layer(page).locator(".battle-fx-tint")).toHaveCount(1);
        expect(
          await stage(page).evaluate((el) => el.getAnimations().length),
        ).toBe(1);
        await capture(page, `${enemy}-thunder-strike`);
        await page.clock.runFor(360);
        await expectClear(page);
      });
    }

    test("晶稜反向瞄準與尖端落點", async ({ page }) => {
      await openBattle(page, { ally: "shanleng", level: 1, enemy: "wild" });
      // Real battle assists use the elemental skill. Exercise the other direction through the renderer.
      await stage(page).evaluate(async (element) => {
        const module = "/src/battle-fx.ts";
        const { battleFx } = await import(module);
        const caster = element.querySelector<HTMLElement>(".battle-ally")!;
        const target = element.querySelector<HTMLElement>(".battle-opponent")!;
        caster.dataset.pose = "charge";
        const demo = battleFx.begin({
          skill: "稜衝",
          side: "ally",
          caster,
          target,
          level: 1,
        });
        element.addEventListener(
          "prism-review-strike",
          () => {
            caster.dataset.pose = "attack";
            target.dataset.pose = "hit";
            demo.strike();
          },
          { once: true },
        );
      });
      await freezeImpact(page, 282);
      const lance = layer(page).locator("[data-lance]").locator("..");
      const angle = await lance.evaluate((element) => {
        const transform = new DOMMatrixReadOnly(
          getComputedStyle(element).transform,
        );
        return Math.atan2(transform.b, transform.a);
      });
      expect(angle).toBeLessThan(-Math.PI / 2);
      await capture(page, "reverse-prism-charge");
      await stage(page).dispatchEvent("prism-review-strike");
      await freezeImpact(page, 325, 35);
      const miss = await lance.evaluate((element) => {
        const tip = element.getBoundingClientRect();
        const frame = document
          .querySelector('.battle-opponent [data-frame="hit"]')!
          .getBoundingClientRect();
        return Math.hypot(
          tip.x - (frame.left + frame.width / 2),
          tip.y - (frame.top + frame.height * 0.55),
        );
      });
      expect(miss).toBeLessThan(8);
      await capture(page, "reverse-prism-tip");
    });

    test("減少動態保留穩定環雷和峰格", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openBattle(page, { ally: "shanleng", level: 20 });
      await clickAttack(page);
      await page.clock.runFor(940);
      await expect(layer(page)).toHaveAttribute("data-reduced", "true");
      await expect(layer(page)).toHaveAttribute("data-phase", "strike");
      await freezeImpact(page, 385, 95);
      await expect(layer(page).locator(".battle-fx-tint")).toHaveCount(0);
      await expect(stage(page).locator("[data-burst]")).toHaveCount(1);
      await expect(stage(page).locator('[data-burst="2"]')).toHaveCount(1);
      expect(
        await stage(page).evaluate((el) => el.getAnimations().length),
      ).toBe(0);
      expect(
        await layer(page)
          .locator("[data-bolt]")
          .evaluateAll((images) =>
            images.every((image) =>
              new URL((image as HTMLImageElement).src).pathname.endsWith(
                "thunder_bolt_1.webp",
              ),
            ),
          ),
      ).toBe(true);
      await capture(page, "reduced-thunder-strike");
      await page.clock.runFor(1010);
      await expectClear(page);
      await expect
        .poll(() => page.evaluate(() => document.getAnimations().length))
        .toBe(0);
    });
  });
}

test("其他靈獸使用文字名牌，主角、卡片、黑幫手下和自動結束不出特效", async ({
  page,
}) => {
  await openBattle(page, { ally: "shuoxin" });
  await page
    .getByRole("button", { name: /^連擊/ })
    .evaluate((button: HTMLButtonElement) => button.click());
  await page
    .getByRole("button", { name: "出牌", exact: true })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expectClear(page);
  await page.clock.runFor(695);
  await expect(plate(page)).toContainText("赫閃");
  await expect(plate(page)).toContainText("爍芯 助攻");
  await expect(layer(page)).toHaveCount(0);
  await page.clock.runFor(650);
  await expectClear(page);
  await page.clock.runFor(650);
  await page
    .getByRole("button", { name: "自動結束" })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expectClear(page);
  await expect(page.locator(".battle-outcome")).toBeVisible();
});

test("解碼失敗時仍顯示名牌", async ({ page }) => {
  await page.route(
    (url) => url.pathname.endsWith("/thunder_ring.webp"),
    (route) =>
      route.request().resourceType() === "image"
        ? route.abort()
        : route.continue(),
  );
  await openBattle(page, { ally: "shanleng", missing: true });
  await clickAttack(page);
  await page.clock.runFor(940);
  await expect(plate(page)).toContainText("環雷");
  await expect(stage(page).locator(".battle-fx-sprite")).toHaveCount(0);
  await page
    .locator("dialog.battle-session")
    .evaluate((dialog: HTMLDialogElement) => dialog.close());
  await page.clock.runFor(1010);
  await expectClear(page);
  await expect
    .poll(() => page.evaluate(() => document.getAnimations().length))
    .toBe(0);
});

test("關閉對話框立即清除已播放的環雷、爆裂和微震", async ({ page }) => {
  await openBattle(page, { ally: "shanleng", level: 20 });
  await clickAttack(page);
  await page.clock.runFor(940);
  await freezeImpact(page, 340, 50);
  await expect(layer(page).locator("[data-bolt]")).toHaveCount(3);
  await expect(stage(page).locator("[data-burst]")).toHaveCount(3);
  await page
    .locator("dialog.battle-session")
    .evaluate((dialog: HTMLDialogElement) => dialog.close());
  await expectClear(page);
  await expect
    .poll(() => page.evaluate(() => document.getAnimations().length))
    .toBe(0);
});
