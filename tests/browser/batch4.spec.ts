import { expect, test, type Page } from "@playwright/test";
import manifest from "../../art/jobs/jobs-manifest.json" with { type: "json" };
import type { boardView } from "../../src/board-view";
import { chenxiBoard } from "../../src/data/chenxi-board";
import { detourLines } from "../../src/data/chenxi-mainline";
import { enterChenxi } from "../../src/game/chenxi";
import { createSave, type Save } from "../../src/game/saves";
import { jumpPolishTile, loadPolishSave } from "./polish-fixtures";

declare global {
  interface Window {
    batch4Board: ReturnType<typeof boardView>;
    batch4Status: { stop(): void }[];
  }
}

const viewports = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];
const genders = ["boy", "girl"] as const;
const track = (page: Page) => page.locator(".board-track");
const pawn = (page: Page) => page.locator(".board-pawn");
const dialog = (page: Page) => page.locator(".board-dialog[open]");
const choice = (page: Page, name: string) =>
  dialog(page).getByRole("button", { name, exact: true });
const battle = (page: Page) => page.locator(".battle-session[open]");
const effect = (page: Page, kind: string) =>
  battle(page).locator(`[data-battle-effect="${kind}"]`);
const status = (page: Page, kind: string) =>
  track(page).locator(`[data-map-status="${kind}"]`);

const properties = Object.fromEntries(
  [1, 4, 7, 11, 14, 17].map((id, index) => [
    id,
    {
      owner: index < 3 ? "player" : "shadow",
      level: (index % 3) + 1,
      invested: 20000,
    },
  ]),
) as Save["chenxi"]["districts"];

function city(gender: Save["gender"]) {
  const save = enterChenxi({
    ...createSave({
      name: gender === "boy" ? "小宇" : "小晴",
      gender,
      birthday: { month: 5, day: 13 },
      bloodType: "A",
    }),
    stage: "graduated",
    education: "university",
    ending: "universityGraduate",
    cash: 200000,
    stats: { fitness: 160, intellect: 180, charm: 100, morality: 100 },
  });
  save.chenxi.introSeen = true;
  save.chenxi.story.shadowIntroSeen = true;
  return save;
}

async function capture(page: Page, scene: string) {
  const folder = process.env.BATCH4_CAPTURE;
  if (!folder) return;
  const { width, height } = page.viewportSize()!;
  await page.screenshot({
    path: `${folder}/${width}x${height}-${scene}.jpg`,
    quality: 86,
    caret: "hide",
  });
}

async function freezeEffects(page: Page, fraction: number) {
  if (!process.env.BATCH4_CAPTURE) return;
  await page.evaluate((progress) => {
    for (const animation of document.getAnimations()) {
      animation.pause();
      const timing = animation.effect!.getTiming();
      animation.currentTime =
        (timing.delay ?? 0) + Number(timing.duration) * progress;
    }
  }, fraction);
}

async function bindBoard(
  page: Page,
  gender: Save["gender"],
  orientation: "portrait" | "landscape",
) {
  await track(page).evaluate(
    async (svg, { gender, orientation, properties }) => {
      const boardModule = "/src/data/chenxi-board.ts";
      const viewModule = "/src/board-view.ts";
      const { chenxiBoard } = await import(boardModule);
      const { boardView } = await import(viewModule);
      const view = boardView(
        svg as unknown as SVGSVGElement,
        chenxiBoard.layouts[orientation],
        orientation,
        chenxiBoard,
        gender,
        false,
        chenxiBoard.maps[orientation],
        () => {},
      );
      view.setDistricts(properties);
      view.place(0, "stand", 1);
      Object.assign(window, { batch4Board: view });
    },
    { gender, orientation, properties },
  );
}

for (const viewport of viewports) {
  test.describe(`批次四 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });
    const orientation =
      viewport.width < viewport.height ? "portrait" : "landscape";

    test("六種立體房子、腳底遮擋與更換所有權", async ({ page }) => {
      const save = city("girl");
      save.chenxi.districts = properties;
      save.boardTile = 1;
      await loadPolishSave(page, save);
      const houses = track(page).locator(".district-house");
      await expect(houses).toHaveCount(6);
      const footprints = [
        [1, 0.41, 0.89, 0.955],
        [4, 0.43, 0.953, 0.991],
        [7, 0.5, 0.944, 0.965],
        [11, 0.39, 0.83, 0.915],
        [14, 0.46, 0.925, 0.949],
        [17, 0.5, 0.966, 0.993],
      ];
      for (const [id, x, y, frontY] of footprints) {
        const { offsetX, offsetY, offsetDepth } = await track(page).evaluate(
          (svg, { id, x, y, frontY }) => {
            const paver = svg.querySelector<SVGImageElement>(
              `[data-tile="${id}"] .paver-top`,
            )!;
            const house = svg.querySelector<SVGImageElement>(
              `#district-house-${id}`,
            )!;
            const center = paver.transform.baseVal.getItem(0).matrix;
            const houseTop = house.y.baseVal.value;
            const houseHeight = house.height.baseVal.value;
            return {
              offsetX:
                house.x.baseVal.value +
                house.width.baseVal.value * x -
                center.e,
              offsetY: houseTop + houseHeight * y - center.f,
              offsetDepth:
                Number(house.dataset.depth) - (houseTop + houseHeight * frontY),
            };
          },
          { id, x, y, frontY },
        );
        expect(offsetX).toBeCloseTo(0);
        expect(offsetY).toBeCloseTo(0);
        expect(offsetDepth).toBeCloseTo(0);
      }
      if (orientation === "portrait") {
        await page.locator("[aria-controls=hud-menu]:visible").first().click();
        await page.getByRole("button", { name: "看全圖", exact: true }).click();
      }
      await capture(page, "houses");
      const top = track(page).locator('[data-tile="1"] .paver-top');
      await expect(top).toHaveAttribute("href", /blank-mine-lv1.webp/);
      if (orientation === "portrait") {
        await page.locator("[aria-controls=hud-menu]:visible").first().click();
        await page.locator("#overview").click();
      }
      await bindBoard(page, "girl", orientation);
      await expect(houses).toHaveCount(6);
      const building = track(page).locator('[data-house-tile="1"]');
      const mask = track(page).locator('#pawn-visible [data-house-cover="1"]');
      const rivalMask = track(page).locator(
        '#rival-visible [data-house-cover="1"]',
      );
      await expect(building).toHaveCSS("pointer-events", "none");
      const path = await track(page).evaluate(() => {
        const board = window.batch4Board;
        const above = [0, 2].sort(
          (a, b) => board.routePlacement(1, a).y - board.routePlacement(1, b).y,
        );
        return above;
      });
      for (const [index, tile] of path.entries()) {
        await track(page).evaluate(
          (_, { tile }) => {
            const board = window.batch4Board;
            board.step(tile, 1, 0.72);
            board.placeRival(tile);
          },
          { tile },
        );
        await expect(mask).toHaveAttribute(
          "visibility",
          index === 0 ? "visible" : "hidden",
        );
        await expect(rivalMask).toHaveAttribute(
          "visibility",
          index === 0 ? "visible" : "hidden",
        );
        await capture(page, index === 0 ? "house-behind" : "house-in-front");
      }
      await page.evaluate((properties) => {
        window.batch4Board.setDistricts({
          ...properties,
          1: { owner: "shadow", level: 3, invested: 20000 },
        });
      }, properties);
      await expect(building).toHaveAttribute("href", /rival-lv3.webp/);
      await expect(top).toHaveAttribute("href", /blank-rival-lv3.webp/);
      await expect(track(page).locator('[data-tile="1"]')).toHaveAttribute(
        "aria-label",
        "街區・影 3 級",
      );
    });

    test("房子缺圖退回舊磚", async ({ page }) => {
      await page.route(
        (url) =>
          url.pathname.endsWith("/chenxi-houses/mine-lv1.webp") &&
          !url.searchParams.has("import"),
        (route) => route.abort(),
      );
      const save = city("boy");
      save.chenxi.districts = properties;
      await loadPolishSave(page, save);
      await expect(track(page).locator(".district-house")).toHaveCount(5);
      await expect(
        track(page).locator('[data-tile="1"] .paver-top'),
      ).toHaveAttribute("href", /chenxi-district-mine-lv1-clay/);
    });

    for (const gender of genders) {
      test(`${gender} 轉職頭像，兩次無靈獸拳頭格台詞不同`, async ({ page }) => {
        const save = city(gender);
        save.stats = {
          fitness: 600,
          intellect: 600,
          charm: 600,
          morality: 600,
        };
        await loadPolishSave(page, save);
        await jumpPolishTile(page, 2);
        await choice(page, "轉職").click();
        await expect(dialog(page)).toContainText("選擇新職業");
        const buttons = dialog(page).locator(".actions button");
        const portraits = buttons.locator("img");
        await expect(portraits).toHaveCount((await buttons.count()) - 1);
        await expect
          .poll(() =>
            portraits.evaluateAll(
              (images: HTMLImageElement[], gender) =>
                images.every(
                  (img) =>
                    img.naturalWidth === 256 &&
                    img.alt === "" &&
                    img.src.includes(`/${gender}-portrait.webp`) &&
                    img.clientWidth === img.clientHeight &&
                    img.clientWidth === (innerWidth < innerHeight ? 48 : 64),
                ),
              gender,
            ),
          )
          .toBe(true);
        await page.mouse.move(1, 1);
        await choice(page, "廚師").focus();
        await dialog(page)
          .getByRole("button", { name: "保全", exact: true })
          .focus();
        await expect(
          dialog(page).locator(".chenxi-job-prompt-portrait"),
        ).toHaveAttribute("src", /guard/);
        await capture(page, `job-choice-${gender}`);
        await choice(page, "返回升遷").click();
        await choice(page, "確定").click();
        const fist = chenxiBoard.tiles.findIndex(
          ({ kind }) => kind === "battle",
        );
        let last = "";
        for (const index of [0, 1]) {
          await jumpPolishTile(page, fist);
          const heading = dialog(page).locator("#board-prompt");
          await expect(heading).toHaveText(new RegExp(detourLines.join("|")));
          const line = (await heading.textContent())!;
          expect(detourLines).toContain(line);
          expect(line).not.toBe(last);
          last = line;
          await expect(battle(page)).toHaveCount(0);
          if (!index && gender === "girl") await capture(page, "detour");
          await choice(page, "確定").click();
        }
      });

      test(`${gender} 廚師前後八格、靈尊飄浮與保全退回`, async ({ page }) => {
        const save = city(gender);
        save.chenxi.job = "廚師";
        await loadPolishSave(page, save, { motion: true });
        await bindBoard(page, gender, orientation);
        const walk = await track(page).evaluate(() => {
          const board = window.batch4Board;
          const pair = [0, 1].sort(
            (a, b) =>
              board.routePlacement(a, a).y - board.routePlacement(b, b).y,
          );
          const sole = () => {
            const sprite = document.querySelector<SVGImageElement>(
              '.board-pawn image[data-pose][visibility="visible"]',
            )!;
            const { y, height } = sprite.getBBox();
            return (
              (y + (height * 188) / 192) * sprite.getCTM()!.d +
              sprite.getCTM()!.f
            );
          };
          const ground: number[] = [];
          for (const [a, b] of [pair, [...pair].reverse()]) {
            for (let i = 0; i < 8; i++) {
              board.step(a, b, (i + 0.5) / 8);
              ground.push(sole());
            }
          }
          board.setPlayerJob("廚師");
          return { pair, ground };
        });
        const layer = track(page).locator('[data-pawn-layer="pawn"]');
        const sprite = pawn(page).locator(
          'image[data-pose][visibility="visible"]',
        );
        await expect(layer).toHaveAttribute("data-job-motion", "walk");
        const frames = await track(page).evaluate((_, [a, b]) => {
          const board = window.batch4Board;
          const values: { href: string | null; y: number }[] = [];
          for (const [from, to] of [
            [a, b],
            [b, a],
          ]) {
            for (let i = 0; i < 8; i++) {
              board.step(from, to, (i + 0.5) / 8);
              const img = document.querySelector<SVGImageElement>(
                '.board-pawn image[data-pose][visibility="visible"]',
              )!;
              const { y, height } = img.getBBox();
              const m = img.getCTM()!;
              values.push({
                href: img.getAttribute("href"),
                y: (y + (height * 188) / 192) * m.d + m.f,
              });
            }
          }
          return values;
        }, walk.pair);
        expect(
          frames.map(
            ({ href }) => href?.match(/(?:front|back)-[1-8]\.webp/)?.[0],
          ),
        ).toEqual(
          ["front", "back"].flatMap((dir) =>
            Array.from({ length: 8 }, (_, i) => `${dir}-${i + 1}.webp`),
          ),
        );
        expect(
          frames.every(
            ({ href, y }, index) =>
              href?.includes(`/${gender}-`) &&
              Math.abs(y - walk.ground[index]) <= 2,
          ),
        ).toBe(true);
        await capture(page, `chef-walk-${gender}`);
        await track(page).evaluate(() =>
          window.batch4Board.setPlayerJob("靈尊"),
        );
        await expect(pawn(page).locator(".pawn-float-ring")).toHaveCount(1);
        await expect(pawn(page).locator(".pawn-float-object")).toHaveCount(3);
        await expect(sprite).toHaveAttribute(
          "href",
          new RegExp(`lingzun/${gender}-pawn-back`),
        );
        await track(page).evaluate(() =>
          window.batch4Board.place(1, "stand", 1),
        );
        await expect(sprite).toHaveAttribute(
          "href",
          new RegExp(`lingzun/${gender}-pawn\\.webp`),
        );
        const running = () =>
          layer.evaluate(
            (el) =>
              el
                .getAnimations({ subtree: true })
                .filter(
                  (a) =>
                    a.playState === "running" &&
                    a.effect?.getTiming().iterations === Infinity,
                ).length,
          );
        await expect.poll(running).toBeGreaterThanOrEqual(5);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await expect.poll(running).toBe(0);
        await expect(pawn(page).locator(".pawn-float-object")).toHaveCount(3);
        await track(page).evaluate(() =>
          window.batch4Board.setPlayerJob("保全"),
        );
        await expect(sprite).toHaveAttribute(
          "href",
          new RegExp(`guard/${gender}-pawn`),
        );
        await expect(pawn(page).locator(".pawn-float-fx")).toHaveCount(0);
        if (process.env.BATCH4_CAPTURE) {
          save.chenxi.job = "靈尊";
          save.boardTile = 1;
          await page.evaluate(
            (save) =>
              localStorage.setItem(
                "virtual-life-web:v3:slot:0",
                JSON.stringify(save),
              ),
            save,
          );
          await page.emulateMedia({ reducedMotion: "no-preference" });
          await page.reload();
          await page
            .getByRole("button", { name: "繼續遊戲", exact: true })
            .click();
          await page.locator("#use-0").click();
          await expect(pawn(page).locator(".pawn-float-object")).toHaveCount(3);
          await capture(page, `lingzun-${gender}`);
        }
      });
    }

    for (const gender of genders) {
      test(`${gender} 的八個第四階職業全數飄浮並支援減少動態`, async ({
        page,
      }) => {
        await loadPolishSave(page, city(gender), { motion: true });
        await bindBoard(page, gender, orientation);
        const layer = track(page).locator('[data-pawn-layer="pawn"]');
        const visible = pawn(page).locator(
          'image[data-pose][visibility="visible"]',
        );
        const ring = pawn(page).locator(".pawn-float-ring");
        const objects = pawn(page).locator(".pawn-float-object");
        const running = () =>
          layer.evaluate(
            (node) =>
              node
                .getAnimations({ subtree: true })
                .filter(
                  (animation) =>
                    animation.playState === "running" &&
                    animation.effect?.getTiming().iterations === Infinity,
                ).length,
          );
        const jobs = manifest.jobs.filter(({ tier }) => tier === 4);
        expect(jobs).toHaveLength(8);

        for (const { id, name } of jobs) {
          await test.step(name, async () => {
            await page.emulateMedia({ reducedMotion: "no-preference" });
            await track(page).evaluate((_, name) => {
              window.batch4Board.place(0, "stand", 1);
              window.batch4Board.setPlayerJob(name);
            }, name);
            await expect(layer).toHaveAttribute("data-job-motion", "float");
            await expect(visible).toHaveAttribute(
              "href",
              new RegExp(`/jobs/${id}/${gender}-pawn\\.webp`),
            );
            await expect(ring).toHaveAttribute(
              "href",
              new RegExp(`/jobs/${id}/fx/glow-ring\\.webp`),
            );
            await expect(objects).toHaveCount(2);
            const urls = await objects.evaluateAll((nodes) =>
              nodes.map((node) => node.getAttribute("href")),
            );
            expect(new Set(urls).size).toBe(2);
            for (const url of urls)
              expect(url).toContain(`/jobs/${id}/fx/float-`);

            await track(page).evaluate(() => {
              const board = window.batch4Board;
              const start = board.routePlacement(0, 0).y;
              const end = board.routePlacement(1, 1).y;
              board.step(start > end ? 0 : 1, start > end ? 1 : 0, 0.5);
            });
            await expect(visible).toHaveAttribute(
              "href",
              new RegExp(`/jobs/${id}/${gender}-pawn-back\\.webp`),
            );
            await expect.poll(running).toBeGreaterThanOrEqual(5);
            await page.emulateMedia({ reducedMotion: "reduce" });
            await expect.poll(running).toBe(0);
            await expect(ring).toBeVisible();
            await expect(objects).toHaveCount(2);
            await expect(pawn(page).locator(".pawn-art")).toHaveCSS(
              "animation-name",
              "none",
            );
            await expect(ring).toHaveCSS("animation-name", "none");
            for (const orbit of await pawn(page)
              .locator(".pawn-float-orbit")
              .all()) {
              await expect(orbit).toHaveCSS("animation-name", "none");
              await expect(orbit).not.toHaveCSS("transform", "none");
            }
          });
        }
      });
    }

    for (const reduced of [false, true]) {
      test(`六種地圖狀態圖層與清除 ${reduced ? "減少動態" : "一般動態"}`, async ({
        page,
      }) => {
        const save = city("girl");
        save.boardTile = 14;
        // This test mounts the shield itself, independently of inventory.
        save.chenxi.mapHand = [];
        await loadPolishSave(page, save, { motion: !reduced });
        await expect(pawn(page)).toHaveAttribute("data-tile", "14");
        await page.clock.install();
        await page.clock.pauseAt(new Date(Date.now() + 1000));
        await page.evaluate(async () => {
          const path = "/src/map-card-fx.ts";
          const fx = await import(path);
          const track = document.querySelector(".board-track")!;
          const pawn = track.querySelector(".board-pawn")!;
          const tile = (id: number) =>
            track.querySelector(`[data-tile="${id}"]`)!;
          const shield = fx.showShield(pawn);
          fx.pulseShield(shield);
          const handles = [
            shield,
            fx.playMirror(pawn, "left", { card: "swiftshoes" }),
            fx.showClosure(tile(14)),
            fx.showRentUp([tile(17), tile(19)]),
            fx.showLost(pawn),
            fx.playBeastAway(tile(11)),
          ];
          Object.assign(window, { batch4Status: handles });
        });
        for (const [kind, count] of [
          ["shield", 1],
          ["mirror", 1],
          ["closure", 1],
          ["rentup", 2],
          ["lost", 1],
          ["beastaway", 1],
        ] as const) {
          await expect(status(page, kind)).toHaveCount(count);
          await expect(status(page, kind).first()).toHaveAttribute(
            "aria-hidden",
            "true",
          );
          await expect(status(page, kind).first()).toHaveCSS(
            "pointer-events",
            "none",
          );
        }
        const sphere = status(page, "shield");
        await expect(sphere.locator("image")).toHaveCount(7);
        await expect(
          sphere.locator('circle[data-layer="shield_glass"]'),
        ).toHaveCount(1);
        await expect(status(page, "closure").locator("image")).toHaveCount(
          reduced ? 2 : 4,
        );
        await expect(status(page, "beastaway").locator("image")).toHaveCount(
          reduced ? 1 : 8,
        );
        const loops = await track(page).evaluate(
          (svg) =>
            svg
              .getAnimations({ subtree: true })
              .filter(
                (animation) =>
                  animation.effect!.getTiming().iterations === Infinity,
              ).length,
        );
        expect(reduced ? loops === 0 : loops > 10).toBe(true);
        await freezeEffects(page, 0.43);
        await capture(page, reduced ? "status-reduced" : "status");
        await page.evaluate(() =>
          window.batch4Status.forEach((handle: { stop(): void }) =>
            handle.stop(),
          ),
        );
        await page.clock.runFor(250);
        await expect(track(page).locator(".map-status-fx")).toHaveCount(0);
      });
    }

    for (const reduced of [false, true]) {
      test(`一般戰鬥回復、閃避、必殺、命中與勝利 ${reduced ? "減少動態" : "一般動態"}`, async ({
        page,
      }) => {
        if (viewport.width === 1280)
          await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto("/");
        await expect(
          page.getByRole("button", { name: "從頭開始", exact: true }),
        ).toBeVisible();
        await page.emulateMedia({
          reducedMotion: reduced ? "reduce" : "no-preference",
        });
        await page.clock.install();
        await page.clock.pauseAt(new Date(Date.now() + 1000));
        const start = async (
          hand: string[],
          enemyHp: number,
          hp: number | null,
          job = "社會新鮮人",
          enemy = "黑幫手下丙",
        ) => {
          await page.evaluate(
            async ({ save, hand, enemyHp, hp, job, enemy }) => {
              save.chenxi.job = job;
              const rules = "/src/game/battle.ts";
              const view = "/src/battle-view.ts";
              const fx = "/src/battle-fx.ts";
              const { Battle, settleBattle } = await import(rules);
              const { playBattle } = await import(view);
              await (await import(fx)).preloadBattleEffects();
              save.chenxi.hp = hp;
              save.chenxi.hand = hand;
              const battle = new Battle(
                save,
                {
                  name: enemy,
                  level: 1,
                  hp: enemyHp,
                  attack: 6,
                  defense: 4,
                  speed: 1,
                },
                () => 0.5,
              );
              battle.collection.splice(hand.length);
              void playBattle(document.body, battle, false, () =>
                settleBattle(battle, () => 0.5),
              );
            },
            { save: city("girl"), hand, enemyHp, hp, job, enemy },
          );
        };
        const play = async (...ids: string[]) => {
          for (const id of ids)
            await battle(page)
              .locator(`button[data-card-id="${id}"]`)
              .first()
              .evaluate((el: HTMLButtonElement) => el.click());
          await battle(page)
            .locator('[data-battle-action="play"]')
            .evaluate((el: HTMLButtonElement) => el.click());
        };
        const close = async () => {
          await battle(page).evaluate((el: HTMLDialogElement) => {
            el.close();
            el.remove();
          });
          await page.clock.runFor(2500);
          await expect(page.locator(".battle-asset-fx")).toHaveCount(0);
        };
        async function snapshot(kind: string, count: number) {
          await expect(effect(page, kind).locator("img")).toHaveCount(count);
          await expect(effect(page, kind)).toHaveAttribute(
            "aria-hidden",
            "true",
          );
          await expect
            .poll(() =>
              effect(page, kind)
                .locator("img")
                .evaluateAll((images: HTMLImageElement[]) =>
                  images.every((img) => img.naturalWidth > 0),
                ),
            )
            .toBe(true);
          if (reduced) {
            const motion = await effect(page, kind).evaluate((root) =>
              root
                .getAnimations({ subtree: true })
                .flatMap((a) => (a.effect as KeyframeEffect).getKeyframes()),
            );
            expect(
              motion.every((frame) => !frame.transform && !frame.translate),
            ).toBe(true);
          }
          await freezeEffects(page, 0.36);
          await capture(page, `battle-${kind}${reduced ? "-reduced" : ""}`);
        }

        await start(
          ["firstaid", "dodge", "power", "berserk", "critical"],
          120,
          24,
        );
        await play("firstaid");
        await snapshot("heal", 4);
        await expect(battle(page).locator(".battle-recovery")).toHaveText(
          /^\+/,
        );
        await close();

        await start(
          ["firstaid", "dodge", "power", "berserk", "critical"],
          120,
          null,
        );
        await play("dodge");
        await page.clock.runFor(290);
        await snapshot("dodge", reduced ? 2 : 3);
        await close();

        await start(
          ["firstaid", "dodge", "power", "berserk", "critical"],
          3,
          null,
        );
        await play("power", "berserk", "critical");
        await expect(battle(page).locator(".battle-special-cue")).toBeVisible();
        const center = battle(page).locator(".battle-center-special");
        await expect(center).toHaveAttribute("data-job", "社會新鮮人");
        await expect(center.locator("strong")).toHaveText("必殺・拚命三郎");
        await expect(center.locator("svg")).toHaveCount(reduced ? 0 : 1);
        await expect(center).toHaveCSS("pointer-events", "none");
        expect(await center.boundingBox()).toEqual(
          await battle(page).locator(".battle-arena").boundingBox(),
        );
        if (!reduced) {
          const offset = await center.evaluate((layer) => {
            const seal = layer.querySelector(".special-seal")!;
            for (const animation of seal.getAnimations()) {
              animation.pause();
              animation.currentTime = 820;
            }
            const ring = seal.querySelector("circle")!.getBoundingClientRect();
            const arena = layer.getBoundingClientRect();
            return Math.hypot(
              ring.left + ring.width / 2 - arena.left - arena.width / 2,
              ring.top + ring.height / 2 - arena.top - arena.height / 2,
            );
          });
          expect(offset).toBeLessThan(1);
          await snapshot("special", 2);
        }
        await page.clock.runFor(reduced ? 290 : 1000);
        if (reduced) await snapshot("special", 1);
        await snapshot("element-hit", reduced ? 1 : 6);
        await page.clock.runFor(580);
        await expect(battle(page).locator(".battle-outcome")).toHaveText(
          "戰鬥勝利",
        );
        await expect(center).toHaveCount(0);
        await snapshot("victory", reduced ? 2 : 16);
        await page.clock.runFor(220);
        await expect(battle(page).locator(".battle-result")).toBeVisible();
        await expect(effect(page, "victory")).toHaveCount(0);
        await close();

        if (!reduced) {
          for (const [job, crest, name, enemy] of [
            ["廚師", "wok", "爆炒烈焰", "黑幫手下丙"],
            ["保全", "riot-shield", "鎮暴盾擊", "影"],
          ]) {
            await start(
              ["firstaid", "dodge", "power", "berserk", "critical"],
              3000,
              null,
              job,
              enemy,
            );
            await play("power", "berserk", "critical");
            await expect(center).toHaveAttribute("data-crest", crest);
            await expect(center.locator("strong")).toHaveText("必殺・" + name);
            await page.clock.runFor(4000);
            await expect(center).toHaveCount(0);
            await expect(
              battle(page).locator('[data-playback="speed"]'),
            ).toBeEnabled();
            await close();
          }
        }
      });
    }
  });
}
