import { expect, test, type Locator, type Page } from "@playwright/test";
import { partners, type PartnerId } from "../../src/data/love-partners";
import { story, galleryKey } from "../../src/game/main-story";
import { createSave, type Save } from "../../src/game/saves";
import { ready, script, skip, slot } from "./chenxi-story-fixtures";
import { expectFatherClueCg, scriptBackground } from "./father-clue-fixtures";

const viewports = [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
  { width: 360, height: 780 },
];
const storyDialog = (page: Page) => page.locator("dialog.story-dialog[open]");

async function expectImage(
  image: Locator,
  name: string,
  portrait: boolean,
  landscape = "1280",
) {
  await expect
    .poll(() =>
      image.evaluate((img: HTMLImageElement) => ({
        src: new URL(img.currentSrc, location.href).pathname,
        width: img.naturalWidth,
        height: img.naturalHeight,
        complete: img.complete,
      })),
    )
    .toEqual({
      src: expect.stringMatching(
        new RegExp(`${name}_${portrait ? "portrait" : landscape}\\.jpg$`),
      ),
      width: portrait ? 720 : 1280,
      height: portrait ? 1280 : 720,
      complete: true,
    });
}

async function expectScript(
  page: Page,
  name: string,
  portrait: boolean,
  landscape?: string,
) {
  const dialog = script(page);
  await expect(dialog).toHaveAttribute(
    "data-cg-orientation",
    portrait ? "portrait" : "landscape",
  );
  await expectImage(scriptBackground(dialog), name, portrait, landscape);
  await expectImage(
    dialog.locator(".chenxi-script-backdrop"),
    name,
    portrait,
    landscape,
  );
  await expect(
    dialog.locator(
      ".chenxi-script-portrait:visible, .chenxi-script-hunter-stand:visible",
    ),
  ).toHaveCount(0);
  const button = dialog.locator(".chenxi-script-next");
  await expect(button).toBeInViewport({ ratio: 1 });
  if (portrait) {
    const bounds = (await button.boundingBox())!;
    expect(bounds.y).toBeGreaterThan(page.viewportSize()!.height * 0.75);
  }
}

async function capture(page: Page, name: string) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  const directory = process.env.PORTRAIT_CG_SCREENSHOTS;
  if (!directory) return;
  const { width, height } = page.viewportSize()!;
  await page.screenshot({
    path: `${directory}/${name}-${width}x${height}.jpg`,
    animations: "disabled",
    quality: 90,
  });
}

async function openRomance(page: Page, partner: PartnerId, wedding: boolean) {
  await page.evaluate(
    async ({ partner, save, wedding }) => {
      const path = "/src/love-view.ts";
      const { playLoveTile } = await import(path);
      const dialog = document.createElement("dialog");
      dialog.className = "love-dialog";
      document.body.append(dialog);
      void playLoveTile(
        dialog,
        {
          ...save,
          partner,
          dating: wedding,
          affection: wedding ? 99 : 60,
          stats: { ...save.stats, charm: 999 },
        },
        { app: document.body, commit() {}, money: String },
      ).finally(() => dialog.remove());
    },
    {
      partner,
      wedding,
      save: {
        ...ready,
        gender: partners[partner].gender === "boy" ? "girl" : "boy",
      },
    },
  );
}

async function openEnding(page: Page, save: Save) {
  await page.evaluate(
    ({ slot, save }) => localStorage.setItem(slot, JSON.stringify(save)),
    { slot, save },
  );
  await page.reload();
  await page.getByRole("button", { name: "繼續遊戲", exact: true }).click();
  await page.locator("#use-0").click();
}

for (const viewport of viewports) {
  const portrait = viewport.width < viewport.height;
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: portrait, reducedMotion: "reduce" });

    test("男女線索與追獵者 CG 的兩層影像與取景", async ({ page }) => {
      await page.goto("/");
      for (const gender of ["male", "female"] as const) {
        for (const scene of ["clue1", "clue2", "clue3"] as const) {
          await playResponsiveScene(page, scene, gender);
          await expectFatherClueCg(script(page), scene, gender, portrait);
          await capture(page, `${scene}-${gender}`);
          await skip(page);
          await expect(script(page)).toHaveCount(0);
        }
        for (const [scene, asset] of [
          ["intro", "boss_entrance"],
          ["opening", "boss_entrance"],
          ["transform", "boss_transform"],
          ["failure", "chenxi_failure"],
        ] as const) {
          await playResponsiveScene(page, scene, gender);
          if (scene === "intro") await advanceToBeat(page, "地面輕輕震了一下");
          if (scene === "transform") await advanceToBeat(page, "人形裂開");
          await expectScript(page, `cg_${asset}_${gender}`, portrait);
          await capture(page, `boss-${scene}-${gender}`);
          await skip(page);
          await expect(script(page)).toHaveCount(0);
        }
      }
    });

    test("八位伴侶的求婚接上各自的婚禮 CG", async ({ page }) => {
      await page.goto("/");
      for (const partner of Object.keys(partners) as PartnerId[]) {
        await openRomance(page, partner, true);
        await page.getByRole("button", { name: /^求婚/ }).click();
        await page.getByRole("button", { name: "確認求婚" }).click();
        const name = `cg_wedding_${partner}`;
        await expectScript(page, name, portrait, "final");
        await expect(scriptBackground(script(page))).toHaveCSS(
          "object-fit",
          portrait ? "cover" : "contain",
        );
        await capture(page, name);
        await skip(page);
        await page.getByRole("button", { name: "確定", exact: true }).click();
      }
    });

    test("畢業、落榜、放榜、告白、畫廊、世界地圖與片尾", async ({ page }) => {
      await page.goto("/");
      const save = createSave({
        name: "小晴",
        gender: "girl",
        birthday: { month: 5, day: 13 },
        bloodType: "A",
      });
      await openEnding(page, {
        ...save,
        stage: "earlyExit",
        ending: "universityExamFail",
      });
      await expectImage(
        page.locator("main.school-ending img.event-background"),
        "cg_first_job",
        portrait,
        "final",
      );
      await expect(
        page.getByRole("button", { name: "前往晨曦市" }),
      ).toBeInViewport({ ratio: 1 });
      await capture(page, "first-job");

      await openEnding(page, {
        ...save,
        gender: "boy",
        stage: "graduated",
        ending: "universityGraduate",
      });
      await expectImage(
        page.locator("main.school-ending img.event-background"),
        "cg_graduation_male",
        portrait,
      );
      await capture(page, "graduation-ending");
      await page.getByRole("button", { name: "查看結算" }).click();
      const bittersweet = storyDialog(page);
      await expectImage(
        bittersweet.locator("img.event-background"),
        "cg_graduation_male",
        portrait,
      );
      for (const name of ["繼續", "記憶畫廊"])
        await expect(
          bittersweet.getByRole("button", { name, exact: true }),
        ).toBeInViewport({ ratio: 1 });
      await capture(page, "graduation-story");
      await bittersweet.getByRole("button", { name: "繼續" }).click();
      await expect(
        page.getByRole("heading", { name: "大學畢業結算" }),
      ).toBeVisible();
      await expectImage(
        page.locator("main.school-ending img.event-background"),
        "cg_graduation_male",
        portrait,
      );
      await expect(
        page.getByRole("button", { name: "前往晨曦市" }),
      ).toBeInViewport({ ratio: 1 });
      if (portrait) {
        const card = (await page.locator(".graduation-summary").boundingBox())!;
        expect(card.y).toBeGreaterThan(viewport.height * 0.58);
      }
      await capture(page, "graduation-summary");

      const fragments = story.map(({ id }) => id);
      await page.evaluate(
        async ({ save, galleryKey, fragments }) => {
          const path = "/src/story-view.ts";
          const { openStoryGallery } = await import(path);
          localStorage.setItem(
            galleryKey,
            JSON.stringify({ seen: fragments, trueEndingSeen: true }),
          );
          void openStoryGallery({ ...save, storyFragments: fragments });
        },
        { save, galleryKey, fragments },
      );
      const gallery = page.locator("dialog.story-gallery[open]");
      await expect(gallery).toHaveCSS(
        "background-image",
        new RegExp(`cg_world_map_${portrait ? "portrait" : "1280"}\\.jpg`),
      );
      await expectImage(
        gallery.locator(".story-card-art[src*='cg_graduation_female']").first(),
        "cg_graduation_female",
        portrait,
      );
      await expectImage(
        gallery.locator(".story-card-art[src*='cg_world_map']").first(),
        "cg_world_map",
        portrait,
      );
      await expectImage(
        gallery.locator(".story-map-thumb").first(),
        "cg_world_map",
        false,
      );
      await capture(page, "memory-gallery");
      await gallery.getByRole("button", { name: "關閉", exact: true }).click();

      await page.evaluate(async () => {
        const path = "/src/story-view.ts";
        const { playTrueStoryEnding } = await import(path);
        void playTrueStoryEnding("girl");
      });
      for (let index = 0; index < 6; index++) {
        if (index < 4) {
          const stage = storyDialog(page).locator(".story-stage");
          await expectImage(
            stage.locator(".event-background"),
            "cg_world_map",
            portrait,
          );
          if (index === 0) await capture(page, "world-map-story");
        }
        await storyDialog(page)
          .getByRole("button", { name: "繼續", exact: true })
          .click();
      }
      await expectImage(
        page.locator(".story-teaser-art"),
        "cg_world_map",
        portrait,
      );
      await capture(page, "credits");
      await expect(page.locator(".story-teaser")).toHaveCount(0);

      await page.evaluate(async () => {
        const path = "/src/exam-view.ts";
        const { resultScene } = await import(path);
        document.querySelector("#app")!.innerHTML = resultScene(
          "大學聯考放榜",
          '<p>錄取</p><button class="action">前往大學篇</button>',
          true,
        );
      });
      await expectImage(
        page.locator(".assessment-result .event-background"),
        "cg_exam_result",
        portrait,
        "final",
      );
      await expect(
        page.getByRole("button", { name: "前往大學篇" }),
      ).toBeInViewport({ ratio: 1 });
      await capture(page, "exam-result");

      await openRomance(page, "lin_xiaoqing", false);
      await page.getByRole("button", { name: "約會", exact: true }).click();
      await expectImage(
        page.locator(".love-confession-bg"),
        "cg_confession_bg",
        portrait,
        "final",
      );
      for (const img of await page.locator(".love-couple img").all()) {
        await img.evaluate((node: HTMLImageElement) => node.decode());
        await expect(img).toBeInViewport({ ratio: 1 });
      }
      await expect(
        page.getByRole("button", { name: "確定", exact: true }),
      ).toBeInViewport({ ratio: 1 });
      await capture(page, "confession");
    });
  });
}

async function playResponsiveScene(
  page: Page,
  scene:
    | "clue1"
    | "clue2"
    | "clue3"
    | "wedding"
    | "intro"
    | "opening"
    | "transform"
    | "failure",
  gender: "male" | "female" = "female",
) {
  await page.evaluate(
    async ({ id, gender }) => {
      const playerPath = "/src/chenxi-tiles/script-player.ts";
      const storyPath = "/src/data/chenxi-story-script.ts";
      const bossPath = "/src/data/boss-script.ts";
      const hunterPath = "/src/chenxi-tiles/hunter-art.ts";
      const lovePath = "/src/love-view.ts";
      const { playScript } = await import(playerPath);
      const { clues, wedding } = await import(storyPath);
      const { bossScene } = await import(bossPath);
      const { hunterCgVariants } = await import(hunterPath);
      const { weddingCg } = await import(lovePath);
      const app = document.body;
      if (id === "clue1" || id === "clue2" || id === "clue3")
        void playScript(app, clues[Number(id.at(-1)) - 1], {
          branches: [gender],
        });
      else if (id === "wedding") {
        const cg = weddingCg("chen_boyu");
        void playScript(app, wedding, {
          background: cg.landscape,
          backgroundPortrait: cg.portrait,
        });
      } else {
        const hunter = {
          intro: [
            bossScene("intro", "introCommon", "introAccepted"),
            "boss_entrance",
          ],
          opening: [bossScene("opening", "opening"), "boss_entrance"],
          transform: [bossScene("transform", "transform"), "boss_transform"],
          failure: [bossScene("failure", "failure"), "chenxi_failure"],
        } as const;
        const [scene, name] = hunter[id as keyof typeof hunter];
        const cg = hunterCgVariants(name, gender === "male" ? "boy" : "girl");
        void playScript(app, scene, {
          background: cg.landscape,
          hunterCg: { portrait: cg.portrait },
          hunterHuman: true,
        });
      }
    },
    { id: scene, gender },
  );
}

async function advanceToBeat(page: Page, beat: string) {
  const dialog = script(page);
  const copy = dialog.locator(".chenxi-script-text");
  await expect(copy).not.toBeEmpty();
  await dialog
    .locator(".chenxi-script-next")
    .evaluate((button: HTMLButtonElement, text) => {
      const copy = button.querySelector(".chenxi-script-text")!;
      for (
        let index = 0;
        index < 16 && !copy.textContent!.includes(text);
        index++
      )
        button.click();
    }, beat);
  await expect(copy).toContainText(beat);
}

test.describe("播放中轉向與退路", () => {
  test.use({ viewport: viewports[1], hasTouch: true, reducedMotion: "reduce" });
  for (const [scene, name, suffix] of [
    ["clue1", "cg_father_clue1_female", "1280"],
    ["wedding", "cg_wedding_chen_boyu", "final"],
    ["intro", "cg_boss_entrance_female", "1280"],
    ["transform", "cg_boss_transform_female", "1280"],
  ] as const) {
    test(`${scene} 轉向時兩層同步並保留台詞`, async ({ page }) => {
      await page.goto("/");
      await playResponsiveScene(page, scene);
      const dialog = script(page);
      const copy = dialog.locator(".chenxi-script-text");
      if (scene === "intro" || scene === "transform") {
        const beat = scene === "intro" ? "地面輕輕震了一下" : "人形裂開";
        await advanceToBeat(page, beat);
      }
      await expectScript(page, name, true, suffix);
      const text = (await copy.textContent())!;
      for (const portrait of [false, true]) {
        await page.setViewportSize(viewports[portrait ? 1 : 0]);
        await expectScript(page, name, portrait, suffix);
        await expect(copy).toHaveText(text);
      }
    });
  }

  test("婚禮與追獵者的直向 CG 404 時使用橫向 CG", async ({ page }) => {
    await page.route(
      (url) =>
        url.pathname.endsWith("_portrait.jpg") &&
        !url.searchParams.has("import"),
      (route) => route.fulfill({ status: 404 }),
    );
    await page.goto("/");
    for (const [scene, name, suffix] of [
      ["wedding", "cg_wedding_chen_boyu", "final"],
      ["transform", "cg_boss_transform_female", "1280"],
    ] as const) {
      await playResponsiveScene(page, scene);
      await expectScript(page, name, false, suffix);
      if (scene === "wedding")
        await expect(scriptBackground(script(page))).toHaveCSS(
          "object-fit",
          "contain",
        );
      const copy = script(page).locator(".chenxi-script-text");
      const text = (await copy.textContent())!;
      await script(page).locator(".chenxi-script-next").click();
      await expect(copy).not.toHaveText(text);
      await skip(page);
    }
  });
});
