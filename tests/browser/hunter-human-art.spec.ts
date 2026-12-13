import { expect, test, type Locator, type Page } from "@playwright/test";
import { bossFixture } from "../boss-fixtures";
import { BossBattle } from "../../src/game/boss-battle";
import { withBoss } from "../../src/game/boss-flow";
import type { Save } from "../../src/game/saves";
import { loadPolishSave, polishViewports } from "./polish-fixtures";

test.describe.configure({ mode: "parallel" });

const slotKey = "virtual-life-web:v3:slot:0";
const cgFiles =
  /\/cg_(boss_(entrance|transform)|chenxi_failure)_.*\.jpg(?:\?no-inline)?$/;
const standFile = /\/hunter-stand(?:-[\w-]+)?\.webp$/;
const calmFile = /\/hunter-calm(?:-[\w-]+)?\.webp$/;
const cast = ".chenxi-script-portrait";
const stand = ".chenxi-script-hunter-stand";
const silhouette = ".chenxi-script-hunter";
const body = ".chenxi-script-hunter-body";
const hunter = `${stand}, ${silhouette}, ${body}, ${cast}[src*="hunter-"]`;
const script = (page: Page, scene: string) =>
  page.locator(`.chenxi-script[open][data-scene="boss-${scene}"]`);
const skip = (dialog: Locator) =>
  dialog.getByRole("button", { name: "跳過" }).click();
const next = (dialog: Locator) =>
  dialog.locator(".chenxi-script-next").press("Enter");
const copy = (dialog: Locator) => dialog.locator(".chenxi-script-text");

async function openSave(page: Page, save: Save, motion = false) {
  if (page.url() === "about:blank") {
    await loadPolishSave(page, save, { motion, waitUntil: "domcontentloaded" });
    return;
  }
  await page.evaluate(
    ({ slotKey, save }) => {
      localStorage.setItem(slotKey, JSON.stringify(save));
    },
    { slotKey, save },
  );
  await page.emulateMedia({
    reducedMotion: motion ? "no-preference" : "reduce",
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "繼續遊戲", exact: true }).click();
  await page.locator("#use-0").click();
}

function ready(gender: Save["gender"] = "girl", introSeen = false) {
  const save = bossFixture(30);
  save.gender = gender;
  save.chenxi.story.gangChoice = gender === "boy" ? "join" : "refuse";
  return withBoss(save, { phase: "ready", introSeen });
}

function battleSave(scene: "transform" | "defeat", attempts = 1) {
  const save = ready();
  const state = new BossBattle(save).state;
  state.hp.enemy.lieleng = 0;
  state.hp.enemy.zhangmu = 0;
  if (scene === "defeat") {
    state.hp.ours = 0;
    state.transformSeen = true;
  }
  return withBoss(save, { attempts, introSeen: true, battle: state });
}

function exhausted() {
  const save = bossFixture();
  save.turn = 60;
  return save;
}

async function advanceTo(dialog: Locator, prefix: string, maxLines: number) {
  for (let i = 0; i < maxLines; i++) {
    if ((await copy(dialog).textContent())?.startsWith(prefix)) break;
    await next(dialog);
  }
  await expect(copy(dialog)).toHaveText(new RegExp(`^${prefix}`));
}

async function image(locator: Locator, src: RegExp, naturalWidth?: number) {
  await expect(locator).toBeVisible();
  await expect(locator).toHaveAttribute("src", src);
  await expect
    .poll(() =>
      locator.evaluate((element: HTMLImageElement) => element.naturalWidth),
    )
    .toBeGreaterThanOrEqual(naturalWidth ?? 1);
}

const background = (dialog: Locator) =>
  dialog.locator(".chenxi-script-art > img:not(.chenxi-script-backdrop)");

async function expectCg(dialog: Locator, file: RegExp) {
  await expect(dialog).toHaveAttribute("data-cg", "true");
  await image(background(dialog), file);
  const portrait = file.source.includes("_portrait");
  for (const layer of [
    background(dialog),
    dialog.locator(".chenxi-script-backdrop"),
  ]) {
    await expect
      .poll(() =>
        layer.evaluate((img: HTMLImageElement) => [
          img.currentSrc,
          img.naturalWidth,
          img.naturalHeight,
          img.complete,
        ]),
      )
      .toEqual([
        expect.stringMatching(file),
        ...(portrait ? [720, 1280] : [1280, 720]),
        true,
      ]);
  }
  await expect(dialog.locator(`${hunter}, ${cast}`)).toHaveCount(0);
}

async function expectFallback(dialog: Locator, file: RegExp) {
  await expect(dialog).not.toHaveAttribute("data-cg", "true");
  await image(background(dialog), file);
}

async function capture(page: Page, name: string) {
  const out = process.env.HUNTER_HUMAN_SCREENSHOTS;
  if (!out || test.info().repeatEachIndex !== 0) return;
  const { width, height } = page.viewportSize()!;
  await page.screenshot({
    path: `${out}/${width}x${height}-${name}.jpg`,
    type: "jpeg",
    quality: 90,
    animations: "disabled",
  });
}

async function hunterPortrait(dialog: Locator, expression: string) {
  await image(
    dialog.locator(cast),
    new RegExp(`hunter-${expression}(?:-[\\w-]+)?\\.webp`),
    256,
  );
  await expect(dialog.locator(stand)).toHaveAttribute("data-visible", "false");
  await expect(dialog.locator(stand)).toBeHidden();
}

async function expectStand(dialog: Locator) {
  await image(dialog.locator(stand), /hunter-stand(?:-[\w-]+)?\.webp/, 640);
  await expect(dialog.locator(stand)).toHaveAttribute("data-visible", "true");
  await expect(dialog.locator(silhouette)).toHaveCount(0);
}

async function expectGeometry(dialog: Locator) {
  await expect
    .poll(() =>
      dialog.evaluate((element) => {
        const left = element.querySelector<HTMLImageElement>(
          ".chenxi-script-hunter-stand",
        )!;
        const right = element.querySelector<HTMLImageElement>(
          ".chenxi-script-portrait",
        )!;
        const slot = left.getBoundingClientRect();
        const caption = element
          .querySelector(".chenxi-script-next")!
          .getBoundingClientRect();
        const stage = element.getBoundingClientRect();
        const contentWidth =
          slot.width - parseFloat(getComputedStyle(left).paddingRight);
        const scale = Math.min(
          contentWidth / left.naturalWidth,
          slot.height / left.naturalHeight,
        );
        const foot = slot.bottom - 20 * scale;
        const position = getComputedStyle(left).objectPosition;
        const rightSlot = right.getBoundingClientRect();

        function alpha(
          img: HTMLImageElement,
          box: DOMRect,
          width: number,
          align: number,
        ) {
          const canvas = document.createElement("canvas");
          canvas.width = stage.width;
          canvas.height = stage.height;
          const ctx = canvas.getContext("2d")!;
          const factor = Math.min(
            width / img.naturalWidth,
            box.height / img.naturalHeight,
          );
          const w = img.naturalWidth * factor;
          const h = img.naturalHeight * factor;
          ctx.drawImage(
            img,
            box.left + (width - w) * align,
            box.bottom - h,
            w,
            h,
          );
          return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        }

        const leftPixels = alpha(left, slot, contentWidth, 0.5);
        const rightPixels = alpha(right, rightSlot, rightSlot.width, 1);
        const overlap = leftPixels.some(
          (value, i) => i % 4 === 3 && value >= 128 && rightPixels[i] >= 128,
        );
        return {
          bottom:
            Math.abs(stage.bottom - slot.bottom - stage.height * 0.23) < 1,
          feetAboveCopy: foot <= caption.top,
          objectPosition: position,
          fits:
            slot.left >= stage.left &&
            rightSlot.right <= stage.right &&
            element.scrollWidth <= element.clientWidth + 1,
          overlap,
        };
      }),
    )
    .toEqual({
      bottom: true,
      feetAboveCopy: true,
      objectPosition: "50% 100%",
      fits: true,
      overlap: false,
    });
}

function assetErrors(page: Page, ignored: RegExp[]) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    // Chromium logs the deliberately intercepted HTTP 404 responses itself.
    if (
      message.type() === "error" &&
      !ignored.some((pattern) => pattern.test(message.location().url))
    )
      errors.push(message.text());
  });
  return errors;
}

for (const viewport of polishViewports) {
  const suffix = viewport.height > viewport.width ? "portrait" : "1280";
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });
    test.describe.configure({ timeout: 60_000 });

    test("男女登場、開場與再戰使用對應 CG，前半保持原來的人物", async ({
      page,
    }) => {
      for (const gender of ["boy", "girl"] as const) {
        const male = gender === "boy";
        const variant = male ? "male" : "female";
        const entrance = new RegExp(
          `cg_boss_entrance_${variant}_${suffix}(?:-[\\w-]+)?\\.jpg`,
        );
        const response = page.waitForResponse(
          (res) =>
            res.request().resourceType() === "image" &&
            entrance.test(res.url()),
        );
        await openSave(page, ready(gender), male);
        const intro = script(page, "intro");
        await expectFallback(intro, /arena_city_/);
        await expect(intro.locator(hunter)).toHaveCount(0);
        await advanceTo(intro, "時間到了", 2);
        await image(intro.locator(cast), /shadow-.*\.webp/);
        await expect(intro.locator(hunter)).toHaveCount(0);
        if (!male) await capture(page, "intro-before-arrival");
        await page.evaluate(
          async (url) => {
            const preload = new Image();
            preload.src = url;
            await preload.decode();
          },
          (await response).url(),
        );
        await advanceTo(intro, "地面輕輕震了一下", 9);
        await expectCg(intro, entrance);
        await expect(background(intro)).toHaveCSS(
          "animation-name",
          male ? "hunter-fade" : "none",
        );
        await expect(background(intro)).toHaveCSS(
          "animation-duration",
          male ? "0.12s" : "0s",
        );
        await capture(page, `intro-entrance-${variant}`);
        await skip(intro);

        const opening = script(page, "opening");
        await expectCg(opening, entrance);
        await expect(background(opening)).toHaveCSS("animation-name", "none");
        if (!male) await capture(page, "opening");
        await skip(opening);
        await expect(page.locator(".hunter-battle[open]")).toBeVisible();

        await openSave(page, ready(gender, true));
        const rematch = script(page, "rematch");
        await expectCg(rematch, entrance);
        await skip(rematch);
        await expect(page.locator(".hunter-battle[open]")).toBeVisible();
      }
    });

    test("變身、失敗與後續分支使用各自背景，戰敗與再敗使用人形立繪", async ({
      page,
    }) => {
      await openSave(page, battleSave("transform"));
      const transform = script(page, "transform");
      await expectCg(
        transform,
        new RegExp(`cg_boss_transform_female_${suffix}(?:-[\\w-]+)?\\.jpg`),
      );
      await capture(page, "transform");
      await advanceTo(transform, "人形裂開", 4);
      await expectCg(
        transform,
        new RegExp(`cg_boss_transform_female_${suffix}(?:-[\\w-]+)?\\.jpg`),
      );
      await skip(transform);
      await image(
        page.locator(".hunter-battle[open] [data-hunter-body=idle]"),
        /hunter_body_idle/,
      );

      for (const end of ["restart", "ordinary"]) {
        await openSave(page, exhausted());
        const failure = script(page, "failure");
        await expectCg(
          failure,
          new RegExp(`cg_chenxi_failure_female_${suffix}(?:-[\\w-]+)?\\.jpg`),
        );
        if (end === "restart") await capture(page, "failure");
        await skip(failure);
        await page
          .getByRole("button", {
            name: end === "restart" ? "從這張地圖開頭重來" : "接受平凡人生",
            exact: true,
          })
          .click();
        await expectFallback(
          script(page, end),
          /event_hallway_final(?:-[\w-]+)?\.jpg/,
        );
        await skip(script(page, end));
      }

      const defeat = script(page, "defeat");
      for (const attempts of [1, 2]) {
        await openSave(page, battleSave("defeat", attempts));
        await expectFallback(defeat, /arena_city_/);
        await expectStand(defeat);
        await expect(defeat.locator(stand)).toHaveCSS(
          "transition-duration",
          "0s",
        );
        await next(defeat);
        await expect(copy(defeat)).toHaveText("就這點程度。");
        await hunterPortrait(defeat, "stern");
        if (attempts === 1) await capture(page, "defeat-hunter");
        await next(defeat);
        await hunterPortrait(defeat, "calm");
        await next(defeat);
        await expect(copy(defeat)).toHaveText(
          attempts === 1
            ? "五個回合。我給你這點時間站起來。"
            : "再給你一次。別以為還有很多次",
        );
        await hunterPortrait(defeat, attempts === 1 ? "calm" : "stern");
        await advanceTo(defeat, "還能走就走", 3);
        await expectStand(defeat);
        await image(defeat.locator(cast), /shadow-.*\.webp/);
        await expectGeometry(defeat);
        if (attempts === 1) await capture(page, "defeat-shadow");
        await next(defeat);
        await image(defeat.locator(cast), /caibo(?:-[\w-]+)?\.webp/);
        await expectGeometry(defeat);
      }
    });

    test("CG、站姿及個別立繪 404 時照原劇情走退路", async ({ page }) => {
      test.setTimeout(120_000);
      const errors = assetErrors(page, [cgFiles, standFile, calmFile]);
      await page.route(cgFiles, (route) => route.fulfill({ status: 404 }));
      await openSave(page, ready("boy"));
      const intro = script(page, "intro");
      await expectFallback(intro, /arena_city_/);
      await expect(intro.locator(hunter)).toHaveCount(0);
      await advanceTo(intro, "地面輕輕震了一下", 10);
      await expectStand(intro);
      await next(intro);
      await hunterPortrait(intro, "smirk");
      await skip(intro);
      const opening = script(page, "opening");
      await expectFallback(opening, /arena_city_/);
      await hunterPortrait(opening, "calm");
      await skip(opening);
      await expect(page.locator(".hunter-battle[open]")).toBeVisible();

      await openSave(page, ready("boy", true));
      const rematch = script(page, "rematch");
      await expectFallback(rematch, /arena_city_/);
      await hunterPortrait(rematch, "calm");
      await skip(rematch);
      await expect(page.locator(".hunter-battle[open]")).toBeVisible();

      await openSave(page, battleSave("transform"));
      const transform = script(page, "transform");
      await expectFallback(transform, /event_riverside_final(?:-[\w-]+)?\.jpg/);
      await expectStand(transform);
      await expect(transform.locator(body)).toHaveCount(0);
      await capture(page, "transform-fallback-before");
      await advanceTo(transform, "原來還有一點意思", 2);
      await hunterPortrait(transform, "smirk");
      await next(transform);
      await hunterPortrait(transform, "stern");
      await next(transform);
      await expect(copy(transform)).toHaveText(/^人形裂開/);
      await image(transform.locator(body), /hunter_body_idle/, 1200);
      await expect(transform.locator(stand)).toHaveCount(0);
      await expect(transform.locator(`${cast}[data-visible=true]`)).toHaveCount(
        0,
      );
      await capture(page, "transform-fallback-after");
      await next(transform);
      await expect(transform.locator(`${cast}[data-visible=true]`)).toHaveCount(
        0,
      );
      await skip(transform);
      await expect(page.locator(".hunter-battle[open]")).toBeVisible();

      await openSave(page, exhausted());
      const failure = script(page, "failure");
      await expectFallback(failure, /event_hallway_final(?:-[\w-]+)?\.jpg/);
      await expectStand(failure);
      await advanceTo(failure, "時間用完了", 3);
      await hunterPortrait(failure, "calm");
      await skip(failure);
      await page.getByRole("button", { name: "從這張地圖開頭重來" }).click();
      await expectFallback(
        script(page, "restart"),
        /event_hallway_final(?:-[\w-]+)?\.jpg/,
      );

      const defeat = script(page, "defeat");
      await page.route(standFile, (route) => route.fulfill({ status: 404 }));
      await openSave(page, battleSave("defeat"));
      await expect(defeat.locator(silhouette)).toHaveText("追獵者");
      await expect(defeat.locator(stand)).toHaveCount(0);

      await page.unroute(standFile);
      await page.route(calmFile, (route) => route.fulfill({ status: 404 }));
      await openSave(page, battleSave("defeat"));
      await expectStand(defeat);
      await next(defeat);
      await hunterPortrait(defeat, "stern");
      await next(defeat);
      await expect(copy(defeat)).toHaveText(/^還不到帶走的時候/);
      await expect(defeat.locator(cast)).toHaveCount(0);
      await expectStand(defeat);
      expect(errors).toEqual([]);
    });
  });
}
