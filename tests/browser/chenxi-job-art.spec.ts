import { experiencedCity } from "./tutorial-fixtures";
import { existsSync, readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import manifest from "../../art/jobs/jobs-manifest.json" with { type: "json" };
import { chenxiBoard } from "../../src/data/chenxi-board";
import { freshman } from "../../src/data/chenxi-jobs";
import { createSave, type Save } from "../../src/game/saves";
import { jumpPolishTile, loadPolishSave } from "./polish-fixtures";

const genders = ["boy", "girl"] as const;
const samples = [
  "guard",
  "nurse",
  "accountant",
  "firefighter",
  "idol",
  "cpa",
  "timewalker",
  "spiritknight",
  "lingzun",
].map((id) => manifest.jobs.find((job) => job.id === id)!);
const viewports = [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
];
const pawn = (page: Page) =>
  page.locator('.board-pawn image[visibility="visible"]');
const hud = (page: Page) => page.locator(".hud-avatar:visible .hud-hero");
const hero = (page: Page) => page.locator(".battle-hero-stand");
const prompt = (page: Page) =>
  page.locator("dialog[aria-labelledby=board-prompt]");

// 走路影格之後才會放到 main；測試涵蓋影格齊全與沿用站姿的情況。
const walkFrame = (id: string, gender: string, pose: string) =>
  `/art/jobs/${id}/walk/${gender}-${pose}.webp?no-inline`;
// 走路影格畫布寬度不一（標準 104×192，打工族／保全與偶像女正面為 144×192）。
const walkCanvasSize = (href: string) => {
  const webp = readFileSync(
    new URL(`../..${href.replace(/\?.*$/, "")}`, import.meta.url),
  );
  const header = webp.toString("ascii", 8, 16);
  if (header === "WEBPVP8X")
    return {
      width: webp.readUIntLE(24, 3) + 1,
      height: webp.readUIntLE(27, 3) + 1,
    };
  if (header === "WEBPVP8L") {
    const packed = webp.readUInt32LE(21);
    return {
      width: (packed & 0x3fff) + 1,
      height: ((packed >>> 14) & 0x3fff) + 1,
    };
  }
  return {
    width: webp.readUInt16LE(26) & 0x3fff,
    height: webp.readUInt16LE(28) & 0x3fff,
  };
};
const hasWalkArt = (id: string, gender: string) =>
  ["front", "back"].every((direction) =>
    Array.from({ length: 8 }, (_, i) =>
      existsSync(
        new URL(
          `../../art/jobs/${id}/walk/${gender}-${direction}-${i + 1}.webp`,
          import.meta.url,
        ),
      ),
    ).every(Boolean),
  );
const jobMotion = (page: Page) =>
  page.locator('[data-pawn-layer="pawn"]').getAttribute("data-job-motion");

function city(gender: Save["gender"], job: string, walking = false) {
  const initial = experiencedCity({
    ...createSave({
      name: gender === "girl" ? "小晴" : "小宇",
      gender,
      birthday: { month: 5, day: 13 },
      bloodType: "A",
    }),
    stage: "graduated",
    education: "university",
    ending: "universityGraduate",
    cash: 70000,
  });
  return {
    ...initial,
    deity: walking ? { id: "lost-envoy", remainingTurns: 3 } : null,
    chenxi: {
      ...initial.chenxi,
      job,
      introSeen: true,
      beast: { id: "b1", species: "shuoxin", level: 1, xp: 0 },
      beastSeq: 1,
      hand: ["power", "firstaid", "allheal", "combo", "dodge"],
    },
  } satisfies Save;
}

async function menu(page: Page, label: string) {
  await page.locator("[aria-controls=hud-menu]:visible").first().click();
  await page.getByRole("button", { name: label, exact: true }).click();
}

async function fight(page: Page) {
  await jumpPolishTile(page, 8);
  await page.getByRole("button", { name: "親自戰鬥", exact: true }).click();
}

async function decoded(img: Locator, url: string) {
  await expect(img).toHaveAttribute("src", url);
  await expect
    .poll(() =>
      img.evaluate(
        (image: HTMLImageElement) => image.complete && image.naturalWidth > 0,
      ),
    )
    .toBe(true);
}

async function clearance(img: Locator, selectors: string) {
  await expect(img).toBeInViewport({ ratio: 0.999 });
  expect(
    await img.evaluate((image, selector) => {
      const box = image.getBoundingClientRect();
      return [...document.querySelectorAll(selector)]
        .filter((element) => {
          const other = element.getBoundingClientRect();
          return (
            other.width > 0 &&
            other.height > 0 &&
            Math.min(box.right, other.right) - Math.max(box.left, other.left) >
              1 &&
            Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) >
              1
          );
        })
        .map((element) => element.id || element.className);
    }, selectors),
  ).toEqual([]);
}

async function capture(page: Page, scene: string) {
  const folder = process.env.JOB_ART_SCREENSHOTS;
  if (!folder) return;
  const { width, height } = page.viewportSize()!;
  await page.screenshot({
    path: `${folder}/${width}x${height}-${scene}.jpg`,
    quality: 90,
    animations: "disabled",
  });
}

test("252 張素材皆可解碼，尺寸符合三種用途", async ({ page }) => {
  await page.goto("/");
  const results = await page.evaluate(
    async ({ jobs, genders }) => {
      const module = "/src/chenxi-job-art.ts";
      const { jobArt } = await import(module);
      const files = jobs.flatMap(({ name }) =>
        genders.flatMap((gender) =>
          ["portrait", "pawn", "stand"].map((kind) => ({
            ...jobArt(name, gender, kind),
            kind,
          })),
        ),
      );
      const invalid: string[] = [];
      for (let offset = 0; offset < files.length; offset += 12) {
        await Promise.all(
          files
            .slice(offset, offset + 12)
            .map(async ({ url, fallback, kind }) => {
              const image = new Image();
              image.src = url;
              await image.decode();
              const { complete, naturalWidth: w, naturalHeight: h } = image;
              const dimensions =
                kind === "portrait"
                  ? w === 256 && h === 256
                  : kind === "pawn"
                    ? w === 232 && h === 394
                    : h === 1024;
              if (!complete || !w || fallback || !dimensions) invalid.push(url);
            }),
        );
      }
      return { count: new Set(files.map(({ url }) => url)).size, invalid };
    },
    { jobs: manifest.jobs, genders },
  );
  expect(results).toEqual({ count: 252, invalid: [] });
});

for (const [viewportIndex, viewport] of viewports.entries()) {
  test.describe(`${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    for (const [index, { id, name, tier }] of samples.entries()) {
      const gender = genders[(index + viewportIndex) % genders.length];
      const floating = tier === 4 || tier === 5;
      test(`${name} ${gender} 的棋盤、HUD 與戰鬥`, async ({ page }) => {
        const root = `/art/jobs/${id}/${gender}`;
        await loadPolishSave(page, city(gender, name, true));
        await expect(page.locator("#roll")).toBeEnabled();
        await expect(pawn(page)).toHaveAttribute(
          "href",
          `${root}-pawn.webp?no-inline`,
        );
        await expect(pawn(page)).toBeVisible();
        const poses = page.locator(".board-pawn image[data-pose]");
        const walks = !floating && hasWalkArt(id, gender);
        if (walks) await expect.poll(() => jobMotion(page)).toBe("walk");
        if (floating)
          await expect(
            page.locator('.board-pawn image[data-pose="back-1"]'),
          ).toHaveAttribute("href", `${root}-pawn-back.webp?no-inline`);
        await expect(poses).toHaveCount(18);
        const geometry = await poses.evaluateAll((nodes) =>
          nodes.map((node) => ({
            pose: node.getAttribute("data-pose"),
            href: node.getAttribute("href"),
            x: Number(node.getAttribute("x")),
            soleY:
              Number(node.getAttribute("y")) +
              Number(node.getAttribute("height")) * 0.98,
            height: Number(node.getAttribute("height")),
          })),
        );
        const height = viewport.width > viewport.height ? 90 : 76;
        for (const pose of geometry) {
          const walkPose =
            walks && pose.pose !== "stand" && pose.pose !== "win";
          if (walkPose) {
            // 走路影格的高度為棋子的 1.08 倍，寬度依原圖畫布比例縮放。
            const walkHeight = height * 1.08;
            expect(pose.href).toBe(walkFrame(id, gender, pose.pose!));
            expect(pose.height).toBeCloseTo(walkHeight, 5);
            const { width: canvasWidth, height: canvasHeight } = walkCanvasSize(
              pose.href!,
            );
            expect(pose.x).toBeCloseTo(
              (-walkHeight * canvasWidth) / canvasHeight / 2,
              5,
            );
            expect(Math.abs(pose.soleY + walkHeight * 0.02)).toBeLessThan(1);
            continue;
          }
          expect(pose.href).toBe(
            `${root}-pawn${floating && pose.pose?.startsWith("back-") ? "-back" : ""}.webp?no-inline`,
          );
          expect(pose.height).toBe(height);
          expect(pose.x).toBeCloseTo((-height * 116) / 197 / 2);
          expect(Math.abs(pose.soleY - (-height * 3) / 197)).toBeLessThan(1);
        }
        const ready = await pawn(page).evaluate(async (node) => {
          const image = new Image();
          image.src = node.getAttribute("href")!;
          await image.decode();
          return image.complete && image.naturalWidth === 232;
        });
        expect(ready).toBe(true);
        await expect(hud(page)).toHaveCount(1);
        for (const img of await hud(page).all()) {
          await decoded(img, `${root}-portrait.webp?no-inline`);
          await clearance(img, "#roll, .hud-menu-trigger");
        }
        // Two ones with 迷途使者 reduce this turn to a single square.
        await page.locator("#roll").click();
        await expect(page.locator(".board-pawn")).toHaveAttribute(
          "data-tile",
          name === "時空行者" || name === "靈尊" ? "2" : "1",
        );
        await expect(pawn(page)).toBeVisible();
        await expect(pawn(page)).toHaveAttribute(
          "href",
          `${root}-pawn.webp?no-inline`,
        );
        await prompt(page)
          .getByRole("button", {
            name: name === "時空行者" || name === "靈尊" ? "繼續工作" : "放棄",
            exact: true,
          })
          .click();
        await expect(page.locator("#roll")).toBeEnabled();
        await capture(page, `board-${id}-${gender}`);

        await fight(page);
        await decoded(hero(page), `${root}-stand.webp?no-inline`);
        await expect(page.locator(".battle-hero [data-frame]")).toHaveCount(0);
        await clearance(hero(page), ".battle-hud, .battle-controls button");
        await capture(page, `battle-${id}-${gender}`);
        if (id === "lingzun") {
          await page.setViewportSize(
            viewportIndex === 0
              ? { width: 1920, height: 1080 }
              : { width: 360, height: 780 },
          );
          await clearance(hero(page), ".battle-hud, .battle-controls button");
        }
      });
    }

    test("轉職路線顯示歷任職等、數值缺口與前置高亮", async ({ page }) => {
      const save = city("girl", "保全");
      save.stats.morality = 210;
      save.stats.intellect = 280;
      save.chenxi.history["保全"] = 2;
      await loadPolishSave(page, save);
      await menu(page, "轉職樹");
      const tree = page.getByRole("dialog", { name: "晨曦市轉職樹" });
      const card = (name: string) => tree.locator(`[data-job="${name}"]`);
      await expect(card("保全")).toContainText("現職");
      await expect(card("消防員")).toContainText("可轉職");
      await expect(card("倉管")).toContainText("差 1 項條件");
      await card("倉管").click();
      const panel = tree.locator("aside");
      await expect(panel).toContainText("道德 210 / 250 還差 40");
      await expect(panel).toContainText("✅ 智力 280 / 250");
      await page.keyboard.press("Escape");
      await card("職業運動員").click();
      await expect(panel).toContainText("保全 Lv.3 ・ 最高 Lv.2，差 1 級");
      for (const name of ["社會新鮮人", "保全", "消防員", "職業運動員"])
        await expect(card(name)).toHaveClass(/on-route/);
      await expect(card("護理師")).not.toHaveClass(/on-route/);
      await capture(page, "route");
      await panel.locator("[data-back]").click();
      await tree.getByRole("button", { name: /立即可轉/ }).click();
      await expect(card("消防員")).toBeVisible();
      await expect(card("倉管")).toHaveCount(0);
      await tree.getByRole("button", { name: "我的下一步" }).click();
      await expect(card("職業運動員")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(tree).toHaveCount(0);
    });

    test("轉職樹逐批載入，切換職業會在原棋盤立即更新", async ({ page }) => {
      const gender = genders[viewportIndex];
      await loadPolishSave(page, city(gender, "保全"));
      await menu(page, "轉職樹");
      const tree = page.getByRole("dialog", { name: "晨曦市轉職樹" });
      await expect(tree.locator("li img")).toHaveCount(43);
      const careers = tree.locator('img[data-src^="/art/jobs/"]');
      await expect(careers).toHaveCount(42);
      expect(await careers.and(tree.locator("img[src]")).count()).toBeLessThan(
        42,
      );
      await decoded(
        tree.locator('img[data-src*="/guard/"]'),
        `/art/jobs/guard/${gender}-portrait.webp?no-inline`,
      );
      await capture(page, `tree-${gender}`);
      // Scroll less than one viewport each time, waiting for visible images
      // before advancing so the observer sees every row.
      const list = tree.locator(".chenxi-tree-list");
      await list.evaluate(async (node) => {
        const visible = () => {
          const { top, bottom } = node.getBoundingClientRect();
          return [...node.querySelectorAll<HTMLImageElement>("img")].filter(
            (image) => {
              const box = image.getBoundingClientRect();
              return box.bottom > top && box.top < bottom;
            },
          );
        };
        const jump = Math.round(node.clientHeight * 0.8);
        const end = node.scrollHeight - node.clientHeight;
        for (let offset = 0; ; offset += jump) {
          node.scrollTop = Math.min(offset, end);
          const images = visible();
          while (images.some((image) => !image.src))
            await new Promise(requestAnimationFrame);
          await Promise.all(images.map((image) => image.decode()));
          if (offset >= end) break;
        }
      });
      const loaded = await careers.evaluateAll((images: HTMLImageElement[]) =>
        images.map((image) => [
          image.getAttribute("src"),
          image.complete,
          image.naturalWidth,
        ]),
      );
      expect(loaded).toEqual(
        expect.arrayContaining(
          manifest.jobs.map(({ id }) => [
            `/art/jobs/${id}/${gender}-portrait.webp?no-inline`,
            true,
            256,
          ]),
        ),
      );
      await tree.getByRole("button", { name: "關閉", exact: true }).click();

      const track = page.locator(".board-track");
      await track.evaluate((node) =>
        node.firstElementChild!.setAttribute("data-kept", ""),
      );
      await jumpPolishTile(page, 2);
      await prompt(page)
        .getByRole("button", { name: "轉職", exact: true })
        .click();
      const chooser = page.getByRole("dialog", { name: "選擇新職業" });
      const firefighter = chooser.getByRole("button", {
        name: "消防員",
        exact: true,
      });
      await firefighter.focus();
      await page.keyboard.press("Enter");
      await decoded(
        chooser.locator("[data-stand]"),
        `/art/jobs/firefighter/${gender}-stand.webp?no-inline`,
      );
      await capture(page, `choice-${gender}`);
      await chooser.locator("[data-confirm]").click();
      const img = prompt(page).locator(".chenxi-job-prompt-portrait");
      await expect(prompt(page)).toContainText("轉職成功");
      await decoded(
        img,
        `/art/jobs/firefighter/${gender}-portrait.webp?no-inline`,
      );
      await expect(pawn(page)).toHaveAttribute(
        "href",
        `/art/jobs/firefighter/${gender}-pawn.webp?no-inline`,
      );
      for (const img of await hud(page).all())
        await decoded(
          img,
          `/art/jobs/firefighter/${gender}-portrait.webp?no-inline`,
        );
      await expect(track.locator("[data-kept]")).toHaveCount(1);
      await capture(page, `changed-${gender}`);
      await prompt(page)
        .getByRole("button", { name: "確定", exact: true })
        .click();
      await expect(img).toHaveCount(0);
    });

    test("社會新鮮人保留原棋子尺寸、HUD 與戰鬥影格", async ({ page }) => {
      const gender = genders[viewportIndex];
      await loadPolishSave(page, city(gender, freshman));
      const url = `/src/board-art/university/${gender}-stand.webp`;
      await expect(pawn(page)).toHaveAttribute("href", url);
      await expect(
        page.locator(".board-pawn image[data-pose=front-1]"),
      ).toHaveAttribute(
        "href",
        `/src/board-art/university/walk/${gender}-front-1.webp`,
      );
      for (const img of await hud(page).all()) {
        const size = await img.getAttribute("data-size");
        await decoded(img, `/art/hud/avatar-${gender}-uni-${size}.webp`);
      }
      await fight(page);
      await decoded(hero(page), url);
      await expect(page.locator(".battle-hero [data-frame]")).toHaveCount(3);
    });

    test("專屬立繪在蓄力、出招與受擊時保留動畫", async ({ page }) => {
      const gender = genders[1 - viewportIndex];
      await loadPolishSave(page, city(gender, "保全", true), { motion: true });
      const track = page.locator(".board-track");
      // 影格齊全時檢查八格走路動畫，沿用站姿時檢查棋子的彈跳傾斜。
      const guardWalks = hasWalkArt("guard", gender);
      if (guardWalks) await expect.poll(() => jobMotion(page)).toBe("walk");
      await track.evaluate(
        (svg, walkPaths) => {
          const player = svg.querySelector(".board-pawn")!;
          new MutationObserver((records) => {
            if (walkPaths.length) {
              const stepped = [
                ...player.querySelectorAll(
                  'image[data-pose][visibility="visible"]',
                ),
              ].some((image) =>
                walkPaths.includes(image.getAttribute("href")!),
              );
              if (stepped) svg.setAttribute("data-walked", "");
              return;
            }
            if (
              records.some(
                ({ target }) =>
                  target instanceof SVGImageElement &&
                  target.getAttribute("transform")?.includes("rotate("),
              )
            )
              svg.setAttribute("data-bounced", "");
          }).observe(player, {
            subtree: true,
            attributes: true,
            attributeFilter: walkPaths.length
              ? ["href", "visibility"]
              : ["transform"],
          });
        },
        guardWalks
          ? ["front", "back"].flatMap((direction) =>
              Array.from({ length: 8 }, (_, i) =>
                walkFrame("guard", gender, `${direction}-${i + 1}`),
              ),
            )
          : [],
      );
      await page.locator("#roll").click();
      await expect(track).toHaveAttribute(
        guardWalks ? "data-walked" : "data-bounced",
        "",
      );
      await prompt(page)
        .getByRole("button", { name: "放棄", exact: true })
        .click();
      await fight(page);
      await decoded(
        hero(page),
        `/art/jobs/guard/${gender}-stand.webp?no-inline`,
      );
      const actor = page.locator(".battle-hero");
      await actor.evaluate((node) => {
        const dialog = node.closest("dialog")!;
        new MutationObserver((records) => {
          for (const { target } of records) {
            if (
              !(target instanceof HTMLElement) ||
              !target.matches(".battle-hero")
            )
              continue;
            const pose = target.dataset.pose;
            const animations = target
              .querySelector(".battle-actor-visual")!
              .getAnimations();
            if (pose && animations.length) dialog.dataset[pose] = "animated";
          }
        }).observe(dialog, {
          subtree: true,
          attributes: true,
          attributeFilter: ["data-pose"],
        });
      });
      for (const id of ["firstaid", "allheal"])
        await page.locator(`.battle-hand button[data-card-id="${id}"]`).click();
      await page.getByRole("button", { name: "出牌", exact: true }).click();
      for (const pose of ["charge", "attack", "hit"])
        await expect(page.locator(".battle-session")).toHaveAttribute(
          `data-${pose}`,
          "animated",
        );
      await expect(actor.locator("[data-frame]")).toHaveCount(0);
    });
  });
}

test("存檔預覽、告白與打卡衝刺使用目前職業", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const save = city("girl", "靈尊");
  await page.addInitScript(
    (initial) => {
      const key = "virtual-life-web:v3:slot:0";
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(initial));
    },
    {
      ...save,
      partner: "chen_boyu",
      affection: 60,
      stats: { ...save.stats, charm: 600 },
    },
  );
  await page.goto("/?debug=chenxi");
  await page.getByRole("button", { name: "繼續遊戲", exact: true }).click();
  const portrait = "/art/jobs/lingzun/girl-portrait.webp?no-inline";
  await decoded(page.locator(".slot-identity .portrait img"), portrait);
  await page.locator("#use-0").click();
  for (const img of await hud(page).all()) {
    await decoded(img, portrait);
    await clearance(img, "#roll, .hud-menu-trigger");
  }
  await jumpPolishTile(
    page,
    chenxiBoard.tiles.findIndex(({ kind }) => kind === "love"),
  );
  const love = page.locator(".love-dialog");
  await love.getByRole("button", { name: "約會", exact: true }).click();
  await decoded(love.getByRole("img", { name: "主角" }), portrait);
  await love.getByRole("button", { name: "確定", exact: true }).click();
  await page.locator("[aria-controls=hud-menu]:visible").first().click();
  await page.locator('[data-chenxi-debug="minigame-commute"]').click();
  const commute = page.locator(".chenxi-commute");
  await commute.getByRole("button", { name: "開始", exact: true }).click();
  await decoded(
    commute.locator(".commute-token.player img"),
    "/art/jobs/lingzun/girl-pawn.webp?no-inline",
  );
});
