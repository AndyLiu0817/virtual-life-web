import { expect, test, type Locator, type Page } from "@playwright/test";
import { bossFixture } from "../boss-fixtures";
import { withBoss, withOutcome } from "../../src/game/boss-flow";
import {
  confirmStarterCards,
  jumpPolishTile,
  loadPolishSave,
  noHorizontalOverflow,
  polishCapture,
  polishViewports,
  scriptDialog,
} from "./polish-fixtures";

test.describe.configure({ mode: "parallel" });

const slot = "virtual-life-web:v3:slot:0";
const button = (parent: Page | Locator, name: string) =>
  parent.getByRole("button", { name, exact: true });
const bounds = async (target: Locator) => (await target.boundingBox())!;
const right = (box: Awaited<ReturnType<typeof bounds>>) => box.x + box.width;
const bottom = (box: Awaited<ReturnType<typeof bounds>>) => box.y + box.height;
const overlaps = (
  a: Awaited<ReturnType<typeof bounds>>,
  b: Awaited<ReturnType<typeof bounds>>,
) => a.x < right(b) && right(a) > b.x && a.y < bottom(b) && bottom(a) > b.y;

async function imageReady(image: Locator) {
  await expect(image).toBeVisible();
  await expect(image).toHaveJSProperty("complete", true);
  expect(
    await image.evaluate((node: HTMLImageElement) => node.naturalWidth),
  ).toBeGreaterThan(0);
}

function capture(page: Page, name: string) {
  if (test.info().repeatEachIndex !== 0) return;
  return polishCapture(page, name);
}

async function nextLine(scene: Locator) {
  await scene.locator(".chenxi-script-next").press("Enter");
}

for (const viewport of polishViewports) {
  const { width, height } = viewport;
  const portrait = width < height;

  test.describe(`${width}×${height}`, () => {
    test.use({ viewport, hasTouch: portrait });

    test("臨時入口沿用獨立除錯存檔", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/");
      const seed = JSON.stringify(withOutcome(bossFixture(), "cleared"));
      await page.evaluate(
        ({ slot, seed }) => localStorage.setItem(slot, seed),
        { slot, seed },
      );
      const entry = page.locator('.title-actions [data-temp-test="chenxi"]');
      await expect(entry).toHaveCount(0);
      await page.goto("/?debug=1");
      await expect(entry).toHaveText("臨時測試：前往晨曦市");
      await expect(button(page, "重玩晨曦市")).toBeVisible();
      await expect(entry).toHaveCSS("background-color", "rgb(232, 199, 174)");
      expect(
        await entry.evaluate((el) => getComputedStyle(el, "::before").content),
      ).toBe("none");
      await expect(page.locator("#debug-chenxi")).toHaveCount(0);
      await expect(entry).toBeInViewport({ ratio: 1 });
      expect((await bounds(entry)).height).toBeGreaterThanOrEqual(44);
      await noHorizontalOverflow(page.locator(".title"));
      for (const selector of [
        ".brand",
        ".title-actions .action:not([data-temp-test])",
        ".title-extras summary",
      ]) {
        for (const target of await page.locator(selector).all())
          expect(overlaps(await bounds(entry), await bounds(target))).toBe(
            false,
          );
      }
      await capture(page, "title");
      await entry.click();
      await confirmStarterCards(page);
      const opening = page.locator(".board-dialog[open]");
      await expect(opening).toContainText("你提著行李走進晨曦市");
      await button(opening, "確定").click();
      await expect(
        page.locator('[data-board-stage="chenxi"] #roll'),
      ).toBeEnabled();
      const stores = await page.evaluate((key) => {
        return {
          player: localStorage.getItem(key),
          debug: JSON.parse(localStorage.getItem(`${key}:debug-chenxi`)!),
        };
      }, slot);
      expect(stores.player).toBe(seed);
      expect(stores.debug).toMatchObject({
        name: "晨曦旅人",
        cash: 200000,
        stats: { intellect: 600, morality: 600, fitness: 600, charm: 600 },
      });

      await page.goto("/?debug=chenxi");
      await expect(entry).toHaveCount(0);
      await page.locator(".title-extras summary").click();
      await button(page, "除錯：前往晨曦市").click();
      await confirmStarterCards(page);
      await expect(opening).toContainText("你提著行李走進晨曦市");
    });

    test("戰鬥道具顯示圖示並保留文字及返回", async ({ page }) => {
      const save = bossFixture(1, "shuoxin");
      save.chenxi.hp = 20;
      Object.assign(save.chenxi.economy.items, { lunchbox: 1, beefnoodle: 1 });
      await loadPolishSave(page, save);
      await jumpPolishTile(page, 8);
      await button(page, "親自戰鬥").click();
      const items = button(page.locator(".battle-session"), "道具");
      await items.click();
      const options = page.getByRole("dialog", { name: "戰鬥道具" });
      for (const name of ["便當 × 1", "牛肉麵 × 1"]) {
        const item = button(options, name);
        const icon = item.locator("img.chenxi-gear-icon");
        await expect(icon).toHaveCount(1);
        await expect(icon).toHaveAttribute("alt", "");
        await imageReady(icon);
        expect((await bounds(item)).height).toBeGreaterThanOrEqual(44);
      }
      const back = button(options, "返回");
      await expect(back.locator("img")).toHaveCount(0);
      await expect(back).toBeInViewport({ ratio: 1 });
      expect((await bounds(back)).height).toBeGreaterThanOrEqual(44);
      await noHorizontalOverflow(options);
      await capture(page, "battle-items");
      const lunchbox = button(options, "便當 × 1");
      await lunchbox.locator("img").evaluate((img: HTMLImageElement) => {
        img.src = "data:image/webp,invalid";
      });
      await expect(lunchbox.locator("img")).toHaveCount(0);
      await expect(lunchbox).toBeEnabled();
      await imageReady(button(options, "牛肉麵 × 1").locator("img"));
      await back.click();
      await expect(options).toBeHidden();
    });

    test("11-3 前七句顯示敗退巨獸，第八句顯示影", async ({ page }) => {
      await loadPolishSave(
        page,
        withBoss(bossFixture(30), { phase: "cleared", introSeen: true }),
      );
      const scene = scriptDialog(page);
      await expect(scene).toHaveAttribute("data-scene", "boss-victory");
      const hunter = scene.locator(".chenxi-script-hunter-defeat");
      await expect(hunter).toHaveAttribute("src", /hunter_body_defeat\.webp/);
      await expect(scene.locator("[data-hunter-body]")).toHaveCount(0);
      const caption = scene.locator(".chenxi-script-next");
      const skip = button(scene, "跳過");
      for (let line = 1; line <= 7; line++) {
        await imageReady(hunter);
        const body = await bounds(hunter);
        expect(body.x).toBeGreaterThanOrEqual(0);
        expect(right(body)).toBeLessThanOrEqual(width);
        expect(bottom(body)).toBeLessThanOrEqual((await bounds(caption)).y);
        expect(overlaps(body, await bounds(skip))).toBe(false);
        if (line === 2) await capture(page, "victory-line-2");
        await nextLine(scene);
      }
      await expect(scene.locator(".chenxi-script-text")).toHaveText("……走了。");
      await expect(hunter).toHaveCount(0);
      const shadow = scene.locator(".chenxi-script-portrait");
      await expect(shadow).toHaveAttribute("src", /shadow-/);
      await imageReady(shadow);
      await capture(page, "victory-line-8");
    });

    test("購地現金變動期間和結束後 HUD、地圖及控制列固定", async ({ page }) => {
      const save = { ...bossFixture(), cash: 200000 };
      save.chenxi.clearedGuardians = [1];
      if (width === 360) save.deity = { id: "gold-maiden", remainingTurns: 5 };
      await loadPolishSave(page, save);
      const notice = page.locator(".hud-bottom #notice");
      await expect(notice).toBeEmpty();
      if (width < height) await expect(notice).toBeHidden();
      await jumpPolishTile(page, 1);
      await button(page, "花錢買下").click();
      const buy = button(page, "買下");
      await expect(buy).toBeEnabled();

      const selectors = [
        ".board-status",
        ".board-map",
        portrait ? ".hud-bottom" : ".board-controls",
      ];
      const layout = () =>
        page.evaluate(
          (selectors) =>
            selectors.map((selector) => {
              const { y, height } = document
                .querySelector(selector)!
                .getBoundingClientRect();
              return { y, height };
            }),
          selectors,
        );
      const before = await layout();
      const delta = page.locator(".hud-cash .hud-delta");
      await buy.evaluate(
        (button: HTMLButtonElement) =>
          new Promise<void>((resolve) => {
            const cash = document.querySelector(".hud-cash")!;
            // Sample while the label is visible, even on a busy browser worker.
            const observer = new MutationObserver(() => {
              const label = cash.querySelector(".hud-delta");
              if (!label) return;
              for (const animation of label.getAnimations()) animation.pause();
              observer.disconnect();
              resolve();
            });
            observer.observe(cash, { childList: true, subtree: true });
            button.click();
          }),
      );
      await expect(delta).toHaveText("−20,000");
      const during = await layout();
      await expect(delta).toBeInViewport({ ratio: 1 });
      const panel = await bounds(
        page.locator(portrait ? ".board-status" : ".board-controls"),
      );
      const label = await bounds(delta);
      expect(label.x).toBeGreaterThanOrEqual(panel.x);
      expect(right(label)).toBeLessThanOrEqual(right(panel));
      expect(label.y).toBeGreaterThanOrEqual(panel.y);
      expect(bottom(label)).toBeLessThanOrEqual(bottom(panel));
      for (const selector of [
        ".hud-value",
        ".hud-turn",
        ".hud-attached:not([hidden])",
      ]) {
        for (const target of await page.locator(selector).all())
          expect(overlaps(label, await bounds(target)), selector).toBe(false);
      }
      // Close the purchase and station dialogs before measuring the HUD again.
      await button(page.locator(".board-dialog[open]"), "確定").click();
      await button(
        page.getByRole("dialog", { name: "派駐靈獸・晨光西町一" }),
        "不換",
      ).click();
      await expect(notice).toHaveText("已自動存檔。");
      if (width < height) {
        const capsule = (await notice.boundingBox())!;
        const controls = (await page.locator(".hud-bottom").boundingBox())!;
        expect(capsule.y + capsule.height).toBeLessThan(controls.y);
      }
      await capture(page, "cash-delta");
      await delta.evaluate((el) => {
        for (const animation of el.getAnimations()) animation.play();
      });
      await expect(delta).toHaveCount(0);
      const after = await layout();
      for (const [index, original] of before.entries()) {
        for (const sample of [during[index], after[index]]) {
          expect(Math.abs(sample.y - original.y)).toBeLessThanOrEqual(0.5);
          expect(Math.abs(sample.height - original.height)).toBeLessThanOrEqual(
            0.5,
          );
        }
      }
    });

    test("進化閃光、剪影與 3050 ms 時長", async ({ page }) => {
      const time = Date.UTC(2030, 0, 1);
      await page.clock.install({ time: time - 1000 });
      await page.clock.pauseAt(time);
      await page.goto("/");
      const save = bossFixture(9, "shuoxin");
      await page.evaluate(async (fixture) => {
        const growthModule = "/src/game/beast-growth.ts";
        const viewModule = "/src/beast-evolution.ts";
        const [{ levelUpBeast }, { showBeastGrowth }] = await Promise.all([
          import(growthModule),
          import(viewModule),
        ]);
        // Capture the next animation callback so samples land at exact milliseconds.
        let next: FrameRequestCallback;
        const start = performance.now();
        window.requestAnimationFrame = (callback) => {
          next = callback;
          return 1;
        };
        Object.assign(window, {
          drawEvolutionFrame: (elapsed: number) => next(start + elapsed),
        });
        void showBeastGrowth(
          document.querySelector("#app"),
          fixture,
          levelUpBeast(fixture.chenxi.beast, 1),
          "debug",
        );
      }, save);
      const evo = page.getByRole("dialog", { name: "靈獸進化" });
      await expect(evo).toHaveAttribute("data-mode", "full");
      const draw = (elapsed: number) =>
        page.evaluate(
          (ms) =>
            (
              window as unknown as { drawEvolutionFrame(ms: number): void }
            ).drawEvolutionFrame(ms),
          elapsed,
        );
      const opacity = (selector: string) =>
        evo
          .locator(selector)
          .evaluate((el) => Number(getComputedStyle(el).opacity));

      for (const elapsed of [1250, 1350, 1400, 1420, 1520, 1700, 2000, 2900]) {
        await draw(elapsed);
        if (elapsed === 1250)
          expect(await opacity(".evo-old .evo-white")).toBeGreaterThanOrEqual(
            0.9,
          );
        if (elapsed >= 1350 && elapsed <= 1420) {
          expect(await opacity(".evo-overlay")).toBeLessThanOrEqual(0.45);
          expect(await opacity(".evo-flash")).toBeLessThanOrEqual(0.6);
          await expect(evo.locator(".evo-burst")).toBeVisible();
        }
        if (elapsed === 1700)
          expect(await opacity(".evo-new .evo-white")).toBeLessThanOrEqual(
            0.35,
          );
        if (elapsed !== 1350 && elapsed !== 1400)
          await capture(page, `evolution-${elapsed}`);
      }
      await draw(3049);
      await expect(evo).toHaveAttribute("data-phase", "evolved");
      await draw(3050);
      await expect(evo).toHaveAttribute("data-phase", "result");
      await expect(evo.getByRole("region", { name: "進化結果" })).toBeVisible();
    });

    for (const gender of ["boy", "girl"] as const) {
      for (const fallback of portrait ? [false, true] : [false]) {
        test(`登場 CG 取景・${gender}${fallback ? "（直向圖 404）" : ""}`, async ({
          page,
        }) => {
          test.setTimeout(120_000);
          const save = bossFixture(30);
          save.gender = gender;
          save.chenxi.story.gangChoice = gender === "boy" ? "join" : "refuse";
          const variant = gender === "boy" ? "male" : "female";
          const usePortrait = portrait && !fallback;
          const asset = new RegExp(
            `cg_boss_entrance_${variant}_${usePortrait ? "portrait" : "1280"}\\.jpg`,
          );
          if (fallback) {
            await page.route(
              (url) =>
                url.pathname.endsWith(
                  `cg_boss_entrance_${variant}_portrait.jpg`,
                ) && !url.searchParams.has("import"),
              (route) => route.fulfill({ status: 404 }),
            );
          }

          async function check(scene: Locator) {
            await expect(scene).toHaveAttribute("data-cg", "true");
            await expect(scene).toHaveAttribute(
              "data-cg-orientation",
              usePortrait ? "portrait" : "landscape",
            );
            const main = scene.locator(
              ".chenxi-script-art > img:not(.chenxi-script-backdrop)",
            );
            await expect(main).toHaveAttribute("src", asset);
            await imageReady(main);
            await expect(main).toHaveCSS(
              "object-fit",
              fallback ? "contain" : "cover",
            );
            if (usePortrait) {
              const box = await bounds(main);
              expect(box).toEqual(await bounds(scene));
              const dialogue = await bounds(
                scene.locator(".chenxi-script-next"),
              );
              expect(dialogue.y).toBeGreaterThan(box.height * 0.75);
              expect(bottom(dialogue)).toBeLessThanOrEqual(bottom(box));
              const backdrop = scene.locator(".chenxi-script-backdrop");
              await expect(backdrop).toHaveAttribute("src", asset);
              await expect(backdrop).toHaveCSS("filter", "none");
              await imageReady(backdrop);
            }
            if (fallback) {
              const box = await bounds(main);
              expect(box.x).toBeCloseTo(0, 0);
              expect(right(box)).toBeCloseTo(width, 0);
              expect(box.width / box.height).toBeCloseTo(1280 / 720, 2);
              expect(bottom(box)).toBeLessThanOrEqual(
                (await bounds(scene.locator(".chenxi-script-next"))).y,
              );
              const backdrop = scene.locator(".chenxi-script-backdrop").last();
              await expect(backdrop).toHaveAttribute("src", asset);
              await expect(backdrop).toHaveCSS("filter", /blur\(/);
              await imageReady(backdrop);
            }
          }

          // Both CG variants are exercised after their load or 404 has settled.
          async function preloadEntrance() {
            const status = await page.evaluate(
              async ({ gender, usePortrait, fallback }) => {
                const module = "/src/chenxi-tiles/hunter-art.ts";
                const { hunterCgVariants, preloadHunterImage } = await import(
                  module
                );
                const { landscape, portrait } = hunterCgVariants(
                  "boss_entrance",
                  gender,
                );
                const selected = preloadHunterImage(
                  usePortrait ? portrait : landscape,
                );
                const missing = fallback
                  ? preloadHunterImage(portrait)
                  : undefined;
                await Promise.all([selected.done, missing?.done]);
                return { selected: selected.status, missing: missing?.status };
              },
              { gender, usePortrait, fallback },
            );
            expect(status.selected).toBe("ready");
            if (fallback) expect(status.missing).toBe("failed");
          }

          await loadPolishSave(page, withBoss(save, { phase: "ready" }));
          const scene = scriptDialog(page);
          await preloadEntrance();
          await expect(scene).toHaveAttribute("data-scene", "boss-intro", {
            timeout: 20_000,
          });
          const copy = scene.locator(".chenxi-script-text");
          for (
            let line = 0;
            line < 15 &&
            !(await copy.textContent())?.startsWith("地面輕輕震了一下");
            line++
          ) {
            await nextLine(scene);
          }
          await expect(copy).toContainText("地面輕輕震了一下");
          await check(scene);
          await capture(
            page,
            `entrance-${variant}${fallback ? "-fallback" : ""}`,
          );
          await button(scene, "跳過").click();
          await expect(scene).toHaveAttribute("data-scene", "boss-opening");
          await check(scene);

          const rematch = withBoss(save, { phase: "ready", introSeen: true });
          await page.evaluate(
            ({ slot, rematch }) => {
              localStorage.setItem(slot, JSON.stringify(rematch));
            },
            { slot, rematch },
          );
          await page.reload();
          const resume = button(page, "繼續遊戲");
          await expect(resume).toBeVisible();
          await preloadEntrance();
          await resume.click();
          await page.locator("#use-0").click();
          await expect(scene).toHaveAttribute("data-scene", "boss-rematch", {
            timeout: 20_000,
          });
          await check(scene);
        });
      }
    }
  });
}
