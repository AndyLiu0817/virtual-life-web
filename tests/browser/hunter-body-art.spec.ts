import { expect, test, type Locator, type Page } from "@playwright/test";
import { bossFixture } from "../boss-fixtures";
import { BossBattle } from "../../src/game/boss-battle";
import { withBoss } from "../../src/game/boss-flow";
import type { Save } from "../../src/game/saves";

test.describe.configure({ mode: "parallel" });

const key = "virtual-life-web:v3:slot:0";
const battle = (page: Page) => page.locator(".hunter-battle[open]");
const scene = (page: Page, name: string) =>
  page.locator(`.chenxi-script[data-scene="boss-${name}"][open]`);
const silhouette = ".hunter-body-silhouette";
const person = ".chenxi-script-hunter-stand";
const frames = ".hunter-opponent [data-hunter-body]";
const pose = (page: Page, name: string) =>
  battle(page).locator(`.hunter-opponent [data-hunter-body="${name}"]`);
const action = (page: Page, name: string) =>
  battle(page).locator(`[data-hunter-action="${name}"]`);
const hunterAssets = /\/hunter_body_.*\.webp$/;

async function load(page: Page, save: Save, reduced = false) {
  await page.emulateMedia({
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  await page.addInitScript(
    ({ key, save }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(save));
      localStorage.setItem(
        "virtual-life-web.battle",
        JSON.stringify({ timer: false }),
      );
      Math.random = () => 0.5;
    },
    { key, save },
  );
  await page.goto("/?debug=chenxi", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "繼續遊戲", exact: true }).click();
  await page.locator("#use-0").click();
}

async function skip(page: Page, name: string) {
  await scene(page, name)
    .getByRole("button", { name: "跳過", exact: true })
    .click();
}

async function start(page: Page) {
  const save = bossFixture(30);
  save.chenxi.weaknesses = 3;
  await load(page, save);
  await page.locator("[aria-controls=hud-menu]:visible").first().click();
  await page.locator('[data-chenxi-debug="boss-start"]').click();
  for (const name of ["intro", "opening"]) {
    await expect(scene(page, name).locator(person)).toHaveCount(0);
    if (name === "opening")
      await expect(scene(page, name)).toHaveAttribute("data-cg", "true");
    await skip(page, name);
  }
  await expect(battle(page)).toHaveAttribute("data-enemy", "lieleng");
}

function bodySave(ours: number) {
  const save = bossFixture(30);
  const state = new BossBattle(save).state;
  state.hp.ours = ours;
  state.hp.enemy.lieleng = 0;
  state.hp.enemy.zhangmu = 0;
  state.transformSeen = true;
  return withBoss(save, {
    phase: "ready",
    attempts: 1,
    introSeen: true,
    battle: state,
  });
}

async function advance(page: Page, clockPaused = false) {
  await action(page, "pass").click();
  const skill = action(page, "skill");
  await ((await skill.isEnabled()) ? skill : action(page, "basic")).click();
  if (
    clockPaused &&
    (await page.evaluate(
      () => !!document.querySelector(".hunter-battle[open][data-playing]"),
    ))
  )
    await page.clock.runFor(1300);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          !!document.querySelector(".chenxi-script[open]") ||
          !document.querySelector(".hunter-battle[open][data-playing]"),
      ),
    )
    .toBe(true);
}

async function reachTransform(page: Page) {
  for (let round = 0; round < 10; round++) {
    if (await scene(page, "transform").count()) break;
    await advance(page);
  }
  await expect(scene(page, "transform")).toBeVisible();
}

async function loaded(image: ReturnType<Page["locator"]>) {
  await expect(image).toBeVisible();
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(1200);
}

async function visiblePoses(page: Page) {
  return battle(page)
    .locator(frames)
    .evaluateAll((images) =>
      images
        .filter((img) => {
          const { display, visibility } = getComputedStyle(img);
          return display !== "none" && visibility === "visible";
        })
        .map((img) => (img as HTMLImageElement).dataset.hunterBody),
    );
}

async function sampleImpact(page: Page, time?: number) {
  return action(page, "basic").evaluate((button: HTMLButtonElement, time) => {
    button.click();
    if (document.querySelector(".hunter-battle[data-playing]")) return true;
    const arena = document.querySelector(".hunter-arena")!;
    for (const animation of arena.getAnimations({ subtree: true })) {
      animation.pause();
      if (time !== undefined) animation.currentTime = time;
    }
    return false;
  }, time);
}

async function freezeClock(page: Page) {
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5_000));
}

async function layoutBox(pose: Locator) {
  return pose.evaluate((img: HTMLImageElement) => ({
    left: img.offsetLeft,
    top: img.offsetTop,
    width: img.offsetWidth,
    height: img.offsetHeight,
  }));
}

async function snapshot(page: Page, size: string, name: string) {
  if (!process.env.HUNTER_BODY_SCREENSHOTS) return;
  await page.screenshot({
    path: `${process.env.HUNTER_BODY_SCREENSHOTS}/${size}-${name}.jpg`,
    type: "jpeg",
    quality: 88,
  });
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 360, height: 780 },
  { width: 1280, height: 800 },
]) {
  const size = `${viewport.width}x${viewport.height}`;
  test.describe(size, () => {
    test.use({ viewport });
    test.describe.configure({ timeout: 45_000 });

    test("11-2、第二階段五姿與 11-3 的先後順序", async ({ page }) => {
      await start(page);
      await expect(
        battle(page).locator(".hunter-opponent .hunter-sprite"),
      ).toBeVisible();
      await expect(battle(page).locator(frames)).toHaveCount(0);
      if (viewport.width === 390)
        await snapshot(page, size, "phase-one-lieleng");

      await reachTransform(page);
      const transform = scene(page, "transform");
      await expect(transform).toHaveAttribute("data-cg", "true");
      await expect(transform.locator('[data-hunter-body="idle"]')).toHaveCount(
        0,
      );
      await expect(transform.locator(person)).toHaveCount(0);
      await snapshot(page, size, "transform");
      await skip(page, "transform");

      const idle = pose(page, "idle");
      await loaded(idle);
      await expect(idle).toHaveAttribute("src", /hunter_body_idle/);
      await expect(battle(page).locator(silhouette)).toHaveCount(0);
      const opponent = battle(page).locator(".hunter-opponent");
      await expect(opponent.locator("strong")).toHaveText("追獵者・巨獸形");
      await expect(battle(page).locator(".hunter-enemy-hp")).toBeVisible();
      await expect(battle(page).locator(".hunter-weaknesses")).toBeVisible();
      const idleBox = (await idle.boundingBox())!;
      const restingLayout = await layoutBox(idle);
      const opponentBox = (await opponent.boundingBox())!;
      expect(idleBox.width / opponentBox.width).toBeGreaterThanOrEqual(1.45);
      expect(idleBox.width / opponentBox.width).toBeLessThanOrEqual(1.55);
      expect(idleBox.x).toBe(opponentBox.x);
      await snapshot(page, size, "idle");

      await action(page, "pass").click();
      // Pause the real CSS animations in the click task, then sample their
      // timeline. This keeps the 90 ms charge window independent of worker load.
      await freezeClock(page);
      const skillFrames = await sampleImpact(page);
      if (!skillFrames)
        await expect(battle(page)).toHaveAttribute("data-impact", "both");
      const samples = skillFrames
        ? ([
            ["hit", 290],
            ["charge", 360],
            ["attack", 290],
            ["idle", 360],
          ] as const)
        : ([
            ["charge", 40],
            ["attack", 150],
            ["hit", 260],
            ["idle", 360],
          ] as const);
      for (const [name, ms] of samples) {
        const frame = pose(page, name);
        if (skillFrames) await page.clock.runFor(ms);
        else {
          await battle(page)
            .locator(".hunter-arena")
            .evaluate((arena, ms) => {
              for (const animation of arena.getAnimations({ subtree: true }))
                animation.currentTime = ms;
            }, ms);
          await expect(frame).toHaveCSS("animation-name", `hunter-${name}`);
          await expect(frame).toHaveCSS("animation-duration", "0.36s");
        }
        await expect.poll(() => visiblePoses(page)).toEqual([name]);
        expect(await layoutBox(frame)).toEqual(restingLayout);
        const arena = (await battle(page)
          .locator(".hunter-arena")
          .boundingBox())!;
        const plate = (await opponent.locator("strong").boundingBox())!;
        // y=61 is the highest opaque pixel across the approved poses.
        expect(idleBox.y + idleBox.height * (61 / 780)).toBeGreaterThanOrEqual(
          Math.max(arena.y, plate.y + plate.height),
        );
        expect(idleBox.x + idleBox.width).toBeLessThanOrEqual(
          arena.x + arena.width,
        );
        if (name !== "idle") await snapshot(page, size, name);
      }
      for (
        let round = 0;
        round < 14 && !(await pose(page, "defeat").count());
        round++
      ) {
        await advance(page, true);
      }
      await loaded(pose(page, "defeat"));
      await expect(scene(page, "victory")).toHaveCount(0);
      const persisted = await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)!),
        key,
      );
      expect(persisted.chenxi.boss.phase).toBe("cleared");
      expect(await layoutBox(pose(page, "defeat"))).toEqual(restingLayout);
      await snapshot(page, size, "defeat");
      await page.clock.runFor(899);
      await expect(pose(page, "defeat")).toBeVisible();
      await page.clock.runFor(1);
      await expect(scene(page, "victory")).toBeVisible();
      await expect(battle(page)).toHaveCount(0);
      await expect(
        scene(page, "victory").locator("[data-hunter-body]"),
      ).toHaveCount(0);
    });

    test("素材 404 時變身與第二階段都退回暫代並可戰勝", async ({ page }) => {
      const errors: string[] = [];
      const requestedCgs = new Set<string>();
      const transformAsset =
        /cg_boss_transform_(?:male|female)_(portrait|1280)\.jpg(?:\?no-inline)?$/;
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        // Chromium itself reports an HTTP 404 for each intercepted image.
        if (
          message.type() === "error" &&
          !hunterAssets.test(message.location().url) &&
          !transformAsset.test(message.location().url)
        )
          errors.push(message.text());
      });
      await page.route(transformAsset, (route) => {
        requestedCgs.add(transformAsset.exec(route.request().url())![1]);
        return route.fulfill({ status: 404 });
      });
      await page.route(hunterAssets, (route) => route.fulfill({ status: 404 }));
      await start(page);
      await reachTransform(page);
      const transform = scene(page, "transform");
      await expect(transform.locator(person)).toBeVisible();
      const portrait = await page.evaluate(
        () => matchMedia("(orientation: portrait)").matches,
      );
      expect([...requestedCgs]).toEqual(
        portrait ? ["portrait", "1280"] : ["1280"],
      );
      for (let line = 0; line < 4; line++)
        await transform.locator(".chenxi-script-next").click();
      await expect(transform).toContainText("人形裂開");
      await expect(transform.locator(".chenxi-script-hunter")).toHaveText(
        "追獵者",
      );
      await skip(page, "transform");
      await expect(battle(page).locator(silhouette)).toBeVisible();
      await expect(battle(page).locator(frames)).toHaveCount(0);
      await snapshot(page, size, "missing");
      for (
        let round = 0;
        round < 14 && !(await scene(page, "victory").count());
        round++
      ) {
        await advance(page);
      }
      await expect(scene(page, "victory")).toBeVisible();
      expect(errors).toEqual([]);
    });

    test("減少動態時只淡化，個別缺姿仍可用待機圖", async ({ page }) => {
      await page.route(/\/hunter_body_attack\.webp$/, (route) =>
        route.fulfill({ status: 404 }),
      );
      let releaseIdle!: () => void;
      const idleResponse = new Promise<void>((resolve) => {
        releaseIdle = resolve;
      });
      await page.route(/\/hunter_body_idle\.webp$/, async (route) => {
        await idleResponse;
        await route.continue();
      });
      const save = bodySave(101);
      save.chenxi.hand = ["dodge", "wall"];
      save.chenxi.boss.battle!.fillerCounts = [0, 0, 0, 0, 0];
      await load(page, save, true);
      await expect(battle(page).locator(silhouette)).toBeVisible();
      await battle(page).locator('[data-card-id="dodge"]').click();
      await action(page, "play").click();
      releaseIdle();
      await loaded(pose(page, "idle"));
      await freezeClock(page);
      const firstSkillFrames = await sampleImpact(page);
      if (firstSkillFrames) await page.clock.runFor(290);
      else await expect(battle(page)).toHaveAttribute("data-impact", "ally");
      await expect(pose(page, "idle")).toHaveCSS(
        "animation-name",
        "hunter-dim",
      );
      await expect.poll(() => visiblePoses(page)).toEqual(["idle"]);

      if (firstSkillFrames) await page.clock.runFor(360);
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await action(page, "pass").click();
      const secondSkillFrames = await sampleImpact(page, 150);
      if (secondSkillFrames) await page.clock.runFor(940);
      else await expect(battle(page)).toHaveAttribute("data-impact", "both");
      await expect(pose(page, "attack")).toHaveCount(0);
      await expect.poll(() => visiblePoses(page)).toEqual(["idle"]);
    });

    test("第二階段戰敗顯示人形站姿，再戰顯示登場 CG", async ({ page }) => {
      await load(page, bodySave(1));
      await loaded(pose(page, "idle"));
      const reachedDefeatPose: string[] = [];
      await page.exposeFunction("recordHunterDefeat", () =>
        reachedDefeatPose.push("defeat"),
      );
      await battle(page).evaluate((dialog) => {
        new MutationObserver((records) => {
          for (const { addedNodes } of records) {
            for (const node of Array.from(addedNodes)) {
              if (
                node instanceof Element &&
                node.querySelector('[data-hunter-body="defeat"]')
              )
                void (
                  window as Window & { recordHunterDefeat?: () => void }
                ).recordHunterDefeat?.();
            }
          }
        }).observe(dialog, { childList: true, subtree: true });
      });
      await advance(page);
      await expect(scene(page, "defeat").locator(person)).toBeVisible();
      expect(reachedDefeatPose).toEqual([]);
      await skip(page, "defeat");
      await expect(page.locator("#roll")).toBeEnabled();
      await page.evaluate((key) => {
        const save = JSON.parse(localStorage.getItem(key)!);
        save.turn = save.chenxi.boss.nextTurn;
        localStorage.setItem(key, JSON.stringify(save));
      }, key);
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: "繼續遊戲", exact: true }).click();
      await page.locator("#use-0").click();
      await expect(scene(page, "rematch")).toHaveAttribute("data-cg", "true");
      await expect(scene(page, "rematch").locator(person)).toHaveCount(0);
    });
  });
}
