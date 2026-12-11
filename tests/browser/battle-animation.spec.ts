import { expect, test, type Locator, type Page } from "@playwright/test";

import manifest from "../../docs/battle-art/manifest.json" with { type: "json" };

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
  options: {
    hp?: number;
    speed?: number;
    enemyHp?: number;
    enemy?: string;
    evolvedAlly?: boolean;
  } = {},
) {
  if (fallback) {
    await page.route(
      (url) =>
        url.pathname.endsWith("/beastA1_lieleng_hit.webp") &&
        !url.searchParams.has("import"),
      (route) => route.abort(),
    );
  }
  await page.goto("/");
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  return page.evaluate(
    async ({ gender, fallback, options }) => {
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
      save.chenxi.beast = options.evolvedAlly
        ? { id: "b1", species: "shanleng", level: 20, xp: 0 }
        : { id: "b1", species: "shuoxin", level: 1, xp: 0 };
      save.chenxi.party = [save.chenxi.beast];
      save.chenxi.beastSeq = 1;
      save.chenxi.hand = ["power", "firstaid", "combo", "dodge"];
      save.chenxi.hp = options.hp ?? null;
      const opponent = {
        name: options.enemy ?? (fallback ? "黑幫手下甲" : "黑幫手下丙"),
        level: 1,
        hp: options.enemyHp ?? 120,
        attack: 10,
        defense: 4,
        speed: options.speed ?? 1,
      };
      const battle = new Battle(save, opponent, () => 0.5);
      void playBattle(document.body, battle, false, () =>
        settleBattle(battle, () => 0.5),
      );
      const images = await Promise.allSettled(
        Array.from(
          document.querySelectorAll<HTMLImageElement>(".battle-actor img"),
          (image) => image.decode(),
        ),
      );
      const failures = images.filter((result) => result.status === "rejected");
      if (failures.length !== Number(fallback)) {
        throw new Error(`動作圖載入失敗數量：${failures.length}`);
      }
      const reference = new Battle(save, opponent, () => 0.5);
      reference.play({ kind: "attack" });
      const afterAttack = [reference.hp, reference.enemyHp] as const;
      reference.auto();
      return {
        afterAttack,
        afterAuto: [reference.hp, reference.enemyHp] as const,
      };
    },
    { gender, fallback, options },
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
  const directory =
    gender === "hp"
      ? process.env.BATTLE_HP_SCREENSHOTS
      : gender.startsWith("batch2-")
        ? process.env.BATTLE_BATCH2_SCREENSHOTS
        : process.env.BATTLE_ANIM_SCREENSHOTS;
  if (!directory) return;
  const { width, height } = page.viewportSize()!;
  await page.screenshot({
    path: `${directory}/${gender}-${phase}-${width < height ? "portrait" : "landscape"}-${width}x${height}.jpg`,
    quality: 90,
  });
}

async function expectHealth(page: Page, hp: number, enemyHp: number) {
  for (const [label, value] of [
    ["主角", hp],
    ["對手", enemyHp],
  ] as const) {
    const bar = page.getByRole("progressbar", { name: `${label} HP` });
    await expect(bar).toHaveAttribute("value", String(value));
    const max = await bar.getAttribute("max");
    await expect(bar.locator("+ strong")).toHaveText(`${value}／${max}`);
  }
}

for (const viewport of viewports) {
  test.describe(`逐格戰鬥 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    for (const gender of ["boy", "girl"] as const) {
      test(`${gender} 普攻、靈獸助攻、還擊與待機`, async ({ page }) => {
        const { afterAttack } = await openBattle(page, gender, false);
        const captureHp =
          gender === "girl" &&
          [390, 1280].includes(viewport.width) &&
          [844, 720].includes(viewport.height);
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
        await expectHealth(page, 83, 120);
        await expect(hero.locator('[data-frame="charge"]')).toBeVisible();
        await expect(enemy.locator(".battle-hit")).toHaveCount(0);
        if (viewport.width < viewport.height) await checkClearance(page);
        await capture(page, gender, "charge");
        if (captureHp) await capture(page, "hp", "charge");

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
        await expectHealth(page, 83, 102);
        await capture(page, gender, "attack");
        if (captureHp) await capture(page, "hp", "opponent-hit");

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

        await expectHealth(page, 83, 86);
        await page.clock.runFor(360);
        await expect(enemy.locator('[data-frame="charge"]')).toBeVisible();
        await expectHealth(page, 83, 86);
        await expect(page.locator(".battle-timer")).toHaveText("36");
        await page.clock.runFor(290);
        await expect(enemy.locator('[data-frame="attack"]')).toBeVisible();
        await expect(hero.locator('[data-frame="hit"]')).toBeVisible();
        await expect(hero.locator(".battle-hit")).toHaveText(/^−\d+$/);
        await freezeImpact(page);
        if (viewport.width < viewport.height) await checkClearance(page);
        await expectHealth(page, 78, 86);
        await capture(page, gender, "hit");
        if (captureHp) await capture(page, "hp", "hero-hit");
        await page.clock.runFor(360);
        await expect(hero.locator(".battle-hero-stand")).toBeVisible();
        await expect(page.locator(".battle-hit")).toHaveCount(0);
        await expect(attack).toBeEnabled();
        await expectHealth(page, ...afterAttack);
      });
    }

    test("減少動態時照常切圖，動作圖載入失敗時沿用立繪", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openBattle(page, "girl", true);
      const hero = page.locator(".battle-hero");
      const enemy = page.locator(".battle-opponent");
      const standing = await hero.boundingBox();
      await page
        .getByRole("button", { name: "普通攻擊", exact: true })
        .evaluate((button) => (button as HTMLButtonElement).click());
      await expect(hero.locator('[data-frame="charge"]')).toBeVisible();
      await expectHealth(page, 83, 120);
      await page.clock.runFor(290);
      await expectHealth(page, 83, 102);
      await expect(hero.locator('[data-frame="attack"]')).toBeVisible();
      await expect(enemy.locator(".battle-sprite-crop img")).toBeVisible();
      await expect(enemy.locator("[data-frame]:visible")).toHaveCount(0);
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

test("對手先動，急救包在還擊之後、助攻之前回血", async ({ page }) => {
  await openBattle(page, "girl", false, { hp: 20, speed: 99 });
  await page
    .getByRole("button", { name: /^急救包/ })
    .evaluate((button) => (button as HTMLButtonElement).click());
  await page
    .getByRole("button", { name: "出牌", exact: true })
    .evaluate((button) => (button as HTMLButtonElement).click());
  await expectHealth(page, 20, 120);
  await page.clock.runFor(290);
  await expectHealth(page, 15, 120);
  await page.clock.runFor(360);
  await expectHealth(page, 57, 120);
  await expect(page.locator(".battle-recovery")).toHaveText("+42");
  await page.clock.runFor(220);
  await expect(
    page.locator('.battle-ally [data-frame="charge"]'),
  ).toBeVisible();
  await expectHealth(page, 57, 120);
  await page.clock.runFor(290);
  await expectHealth(page, 57, 104);
});

test("最後一擊播完才出現勝負；自動結束直接更新 HP", async ({ page }) => {
  await openBattle(page, "girl", false, { enemyHp: 10 });
  await page
    .getByRole("button", { name: "普通攻擊", exact: true })
    .evaluate((button) => (button as HTMLButtonElement).click());
  await expectHealth(page, 83, 10);
  await page.clock.runFor(290);
  await expectHealth(page, 83, 0);
  await expect(page.locator(".battle-outcome")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "自動結束" })).toBeDisabled();
  await page.clock.runFor(360);
  await expect(page.locator(".battle-outcome")).toHaveText("戰鬥勝利");

  const { afterAuto } = await openBattle(page, "girl", false);
  await page
    .getByRole("button", { name: "普通攻擊", exact: true })
    .evaluate((button) => (button as HTMLButtonElement).click());
  await page.clock.runFor(1950);
  await page
    .getByRole("button", { name: "自動結束" })
    .evaluate((button) => (button as HTMLButtonElement).click());
  await expectHealth(page, ...afterAuto);
  await expect(page.locator(".battle-outcome")).toHaveText("戰鬥勝利");
  await expect(page.locator(".battle-actor[data-pose]")).toHaveCount(0);
});

for (const viewport of [viewports[0], viewports[2]]) {
  test.describe(`第二批逐格戰鬥 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    for (const [name, sprite, id, flipped] of [
      ["赫輪", "赫輪", "helun", true],
      ["曦樞", "曦樞", "xishu", true],
      ["黑幫手下甲", "裂稜", "lieleng", false],
    ] as const) {
      test(`${sprite} 受擊與還擊、霆冕助攻`, async ({ page }) => {
        const { afterAttack } = await openBattle(page, "girl", false, {
          enemy: name,
          evolvedAlly: true,
          enemyHp: 240,
        });
        const ally = page.locator('.battle-ally[data-sprite="霆冕"]');
        const enemy = page.locator(`.battle-opponent[data-sprite="${sprite}"]`);
        await expect(ally.locator(".battle-sprite-flipped")).toHaveCount(1);
        await expect(enemy.locator(".battle-sprite-flipped")).toHaveCount(
          Number(flipped),
        );
        const attack = page.getByRole("button", {
          name: "普通攻擊",
          exact: true,
        });
        await attack.evaluate((button) =>
          (button as HTMLButtonElement).click(),
        );
        await expectHealth(page, 83, 240);
        await page.clock.runFor(290);
        await expect(enemy.locator('[data-frame="hit"]')).toBeVisible();
        await page.clock.runFor(360);
        await expect(ally.locator('[data-frame="charge"]')).toBeVisible();
        await page.clock.runFor(290);
        await expect(ally.locator('[data-frame="attack"]')).toBeVisible();
        await expect(enemy.locator('[data-frame="hit"]')).toBeVisible();
        await freezeImpact(page);
        await checkClearance(page);
        await capture(page, `batch2-${id}`, "hit");
        await page.clock.runFor(360);
        await expect(enemy.locator('[data-frame="charge"]')).toBeVisible();
        await page.clock.runFor(290);
        await expect(enemy.locator('[data-frame="attack"]')).toBeVisible();
        await freezeImpact(page);
        await checkClearance(page);
        await capture(page, `batch2-${id}`, "attack");
        await page.clock.runFor(360);
        await expect(enemy.locator(".battle-sprite-crop img")).toBeVisible();
        await expectHealth(page, ...afterAttack);
      });
    }
  });
}

async function leftmostEnemyPixel(image: Locator) {
  return image.evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const { width, height } = canvas;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, width, height);
    const flipped = !!img.closest(".battle-sprite-flipped");
    const rect = img.getBoundingClientRect();
    for (let x = 0; x < width; x++) {
      const column = flipped ? width - x - 1 : x;
      for (let y = 0; y < height; y++) {
        if (data[(y * width + column) * 4 + 3] >= 16)
          return rect.left + (x * rect.width) / width;
      }
    }
    throw new Error("找不到 alpha ≥ 16 的像素");
  });
}

for (const viewport of [
  viewports[0],
  viewports[1],
  { width: 1440, height: 900 },
]) {
  test.describe(`敵方左側淨空 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    const portrait = viewport.width < viewport.height;
    const enemies =
      viewport.width === 390
        ? manifest.beasts.map(({ name }) => name)
        : ["裂稜", "埴圓", "森輪", "疊蔭"];
    for (const sprite of enemies) {
      test(sprite, async ({ page }) => {
        const lieleng = sprite === "裂稜";
        await openBattle(page, "girl", false, {
          enemy: lieleng ? "黑幫手下甲" : sprite,
          evolvedAlly: true,
          enemyHp: 240,
        });
        const enemy = page.locator(`.battle-opponent[data-sprite="${sprite}"]`);
        const idle = enemy.locator(".battle-sprite-crop img");
        const directory = process.env.POSE_FIX_SCREENSHOTS;
        const capturePhase = async (phase: string) => {
          if (directory && lieleng && viewport.width !== 360)
            await page.screenshot({
              path: `${directory}/lieleng-${phase}-${viewport.width}x${viewport.height}.jpg`,
              quality: 90,
            });
        };

        await expect(enemy).toHaveAttribute("data-frames-ready", "");
        const idleLeft = await leftmostEnemyPixel(idle);
        if (lieleng && portrait) {
          expect(idleLeft).toBeGreaterThanOrEqual(4);
          expect(idleLeft).toBeLessThanOrEqual(6);
        }
        await capturePhase("stand");

        await page
          .getByRole("button", { name: "普通攻擊", exact: true })
          .evaluate((button: HTMLButtonElement) => button.click());
        await page.clock.runFor(290);
        for (const [phase, peak] of [
          ["hit", 220 * 0.22],
          ["charge", null],
          ["attack", 220 * 0.28],
        ] as const) {
          const frame = enemy.locator(`[data-frame="${phase}"]`);
          await expect(frame).toBeVisible();
          if (peak !== null) {
            // Inspect both the untransformed position and the furthest keyframe.
            for (const time of [0, peak]) {
              await enemy.evaluate((actor, time) => {
                const motion = actor.getAnimations()[0];
                motion.pause();
                motion.currentTime = time;
              }, time);
              expect(
                await leftmostEnemyPixel(frame),
                `${sprite} ${phase} @ ${time}ms`,
              ).toBeGreaterThanOrEqual(portrait ? 4 : 0);
            }
          } else {
            expect(
              await leftmostEnemyPixel(frame),
              `${sprite} ${phase}`,
            ).toBeGreaterThanOrEqual(portrait ? 4 : 0);
          }
          await capturePhase(phase);
          if (phase === "hit") await page.clock.runFor(1010);
          if (phase === "charge") await page.clock.runFor(290);
        }
        await page.clock.runFor(360);
        await expect(idle).toBeVisible();
        expect(await leftmostEnemyPixel(idle)).toBeCloseTo(idleLeft, 2);
      });
    }
  });
}
