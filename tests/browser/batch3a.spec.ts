import { expect, test, type Locator, type Page } from "@playwright/test";
import type { BoardStage } from "../../src/data/school-board";
import { chooseClub } from "../../src/game/clubs";
import { createSave, type Save } from "../../src/game/saves";
import { story } from "../../src/game/main-story";
import { confirmStarterCards } from "./polish-fixtures";

const slot = "virtual-life-web:v3:slot:0";
const player = createSave({
  name: "小晴",
  gender: "girl",
  birthday: { month: 5, day: 13 },
  bloodType: "A",
});
const roll = (page: Page) => page.locator("#roll");
const dialog = (page: Page) => page.locator("dialog[open]");
const button = (scope: Page | Locator, name: string | RegExp) =>
  scope.getByRole("button", { name, exact: true });

function school(stage: BoardStage, fields: Partial<Save> = {}): Save {
  return {
    ...chooseClub({ ...player, stage }, stage, "study"),
    cash: 40_000,
    stageIntroSeen: ["high", "university"],
    ...fields,
  };
}

async function load(page: Page, save: Save) {
  if (page.url() === "about:blank") {
    await page.addInitScript(
      ([key, data]) => {
        if (!localStorage.getItem(key))
          localStorage.setItem(key, JSON.stringify(data));
      },
      [slot, save] as const,
    );
    await page.goto("/", { waitUntil: "commit" });
  } else {
    await page.evaluate(
      ([key, data]) => localStorage.setItem(key, JSON.stringify(data)),
      [slot, save] as const,
    );
    await page.reload({ waitUntil: "commit" });
  }
  await button(page, "繼續遊戲").click();
  await page.locator("#use-0").click();
}

async function read(page: Page): Promise<Save> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), slot);
}

async function useRolls(page: Page, values: number[]) {
  await page.evaluate((values) => {
    Math.random = () => values.shift() ?? 0.45;
  }, values);
}

async function capture(page: Page, name: string) {
  const directory = process.env.BATCH3A_SCREENSHOTS;
  if (!directory || test.info().repeatEachIndex) return;
  await page
    .locator("img:visible")
    .evaluateAll((images) =>
      Promise.all(
        images.map((node) =>
          (node as HTMLImageElement).decode().catch(() => {}),
        ),
      ),
    );
  await page.screenshot({
    path: `${directory}/${name}-${page.viewportSize()!.width}.jpg`,
    animations: "disabled",
  });
}

async function fit(page: Page, locator: Locator) {
  await expect(locator).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    page.viewportSize()!.width,
  );
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test.describe(`3A ${viewport.width}×${viewport.height}`, () => {
    test.describe.configure({ timeout: 90_000 });
    test.use({ viewport, reducedMotion: "reduce" });
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        Math.random = () => 0.45;
      });
    });

    test("大學資工重擲、使用紀錄及新學年", async ({ page }) => {
      await load(
        page,
        school("university", { turn: 4, major: "cs", boardTile: 23 }),
      );
      await useRolls(page, [0.1, 0.35, 0.35, 0.1, 0.1]);
      await roll(page).click();
      const reroll = dialog(page).getByRole("heading", {
        name: "要用資工系技能重擲嗎？（每學年一次）",
      });
      await fit(page, reroll);
      await capture(page, "cs-reroll");
      await button(dialog(page), "重擲").click();
      await expect(page.locator(".dice span")).toHaveText(["1", "1"]);
      const shop = page.getByRole("dialog", { name: "福利社" });
      await button(shop, "離開").click();
      await expect(dialog(page)).toContainText("升上大二");
      await button(dialog(page), "確定").click();
      await expect(roll(page)).toBeEnabled();
      expect((await read(page)).majorSkillYear).toBe(1);
      await expect(page.locator(".hud-turn dd")).toHaveText(
        "大二・第 6／20 回合",
      );
      await expect(page.locator(".hud-major")).toContainText("本學年可用");
    });

    test("大學體育技能讓每顆骰子使用選定範圍", async ({ page }) => {
      await load(
        page,
        school("university", { major: "sports", boardTile: 17 }),
      );
      await useRolls(page, [0.1, 0.1, 0.1]);
      await button(page, "體育系技能").click();
      await fit(page, button(dialog(page), "大步（4–6）"));
      await capture(page, "sports-range");
      await button(dialog(page), "大步（4–6）").click();
      await expect(page.locator(".dice span")).toHaveText(["4", "4"]);
      await button(
        page.getByRole("dialog", { name: "福利社" }),
        "離開",
      ).click();
      await expect(roll(page)).toBeEnabled();
      await expect(button(page, "體育系技能")).toBeHidden();
      expect((await read(page)).majorSkillYear).toBe(1);
    });

    test("法律系顯示兩個事件，選到選擇型事件後只結算所選選項", async ({
      page,
    }) => {
      const initial = school("university", { major: "law", boardTile: 6 });
      await load(page, initial);
      await useRolls(page, [0.1, 0.1, 0.1, 0.8, 0.1, 0.175, 0.9, 0.325, 0]);
      await roll(page).click();
      const choices = dialog(page).locator(".activity-option");
      await expect(choices).toHaveCount(2);
      await expect(choices.first()).toContainText("厭世貓拿鐵");
      await expect(choices.first()).toContainText("有選擇");
      await expect(choices.last()).toContainText("現金 −300 元");
      await capture(page, "law-choice");
      await choices.first().click();
      await expect(dialog(page).locator(".event-label")).toHaveText("選擇事件");
      await expect(dialog(page).locator(".activity-option")).toHaveCount(2);
      await button(dialog(page), /收代言費/).click();
      await expect(dialog(page)).toContainText("現金 ＋1,000 元");
      await button(dialog(page), "確定").click();
      await expect(roll(page)).toBeEnabled();
      expect(await read(page)).toMatchObject({
        cash: initial.cash + 1_000,
        experience: initial.experience + 5,
      });
    });

    test("國中社團第二次來訪可改選社團", async ({ page }) => {
      const start = school("junior", {
        boardTile: 1,
        previousTile: 0,
        clubHistory: [{ stage: "junior", clubId: "study", visits: 1 }],
      });
      await load(page, start);
      await useRolls(page, [0.08, 0.08, 0.08]);
      await roll(page).click();
      await expect(dialog(page).locator(".activity-option strong")).toHaveText([
        "輕鬆參加",
        "認真練習",
        "拚命衝刺",
        "轉社團",
      ]);
      await fit(page, button(dialog(page), "轉社團"));
      await capture(page, "junior-club");
      await button(dialog(page), "轉社團").click();
      await expect(dialog(page).locator(".activity-option")).toHaveCount(7);
      await dialog(page)
        .getByRole("button", { name: /體育社/ })
        .click();
      await button(dialog(page), "確定").click();
      await expect(roll(page)).toBeEnabled();
      expect(await read(page)).toMatchObject({
        clubHistory: [{ stage: "junior", clubId: "sports", visits: 2 }],
        cash: start.cash,
        stats: start.stats,
      });
    });

    test("福利社每次造訪補回限購", async ({ page }) => {
      const start = school("high");
      await load(page, start);
      await useRolls(page, [0.08, 0.08, 0.08]);
      await roll(page).click();
      const shop = page.getByRole("dialog", { name: "福利社" });
      const notes = shop.getByRole("button", { name: /參考書套組/ });
      await expect(notes).toContainText("本次限購 2 件");
      await capture(page, "school-shop");
      await notes.click();
      await notes.click();
      await expect(notes).toBeDisabled();
      await button(shop, "離開").click();
      await expect(roll(page)).toBeEnabled();
      await useRolls(page, [0.08, 0.55, 0.55]);
      await roll(page).click();
      await expect(notes).toContainText("本次限購 2 件");
      await expect(notes).toBeEnabled();
    });

    test("兩次踏上大賽格都可參賽，已比賽不再自動開賽", async ({ page }) => {
      const start = school("junior", { boardTile: 19, previousTile: 8 });
      let save = start;
      for (let visit = 1; visit <= 2; visit++) {
        await load(page, {
          ...save,
          boardTile: start.boardTile,
          previousTile: start.previousTile,
          turn: visit === 2 ? 7 : 0,
        });
        await useRolls(page, [0.08, 0.08, 0.08]);
        await roll(page).click();
        await expect(dialog(page)).toContainText("虛擬城大賽");
        if (visit === 1) await capture(page, "contest");
        await dialog(page)
          .getByRole("button", { name: /風采秀/ })
          .click();
        await dialog(page)
          .getByRole("button", { name: /晴天郵差/ })
          .click();
        await button(dialog(page), "確定").click();
        await expect(roll(page)).toBeEnabled();
        save = await read(page);
        expect(save.competitions).toHaveLength(visit);
        expect(save.competitions.at(-1)).toMatchObject({ matchNumber: visit });
      }
    });

    test("記憶翻牌十六張牌全在遊戲區內且沒有碰到計分欄", async ({ page }) => {
      await page.goto("/", { waitUntil: "commit" });
      await expect(button(page, "從頭開始")).toBeVisible({ timeout: 60_000 });
      await page.evaluate(async (path) => {
        const { playMinigameRound } = await import(path);
        const modal = document.createElement("dialog");
        modal.className = "activity-dialog";
        document.querySelector("#app")!.append(modal);
        void playMinigameRound(modal, "memory");
      }, "/src/minigame-view.ts");
      await button(dialog(page), "開始").click();
      const cards = dialog(page).locator(".mg-card");
      await expect(cards).toHaveCount(16);
      const hud = (await dialog(page).locator(".mg-hud").boundingBox())!;
      const field = (await dialog(page).locator(".mg-field").boundingBox())!;
      for (const card of await cards.all()) {
        await fit(page, card);
        const box = (await card.boundingBox())!;
        const sprite = card.locator("img");
        await expect(sprite).toBeInViewport({ ratio: 1 });
        const artwork = (await sprite.boundingBox())!;
        expect(artwork.y).toBeGreaterThanOrEqual(box.y);
        expect(artwork.y + artwork.height).toBeLessThanOrEqual(
          box.y + box.height + 0.1,
        );
        expect(box.x).toBeGreaterThanOrEqual(field.x);
        expect(box.x + box.width).toBeLessThanOrEqual(field.x + field.width);
        expect(box.y).toBeGreaterThanOrEqual(
          Math.max(field.y, hud.y + hud.height) - 0.1,
        );
        expect(box.y + box.height).toBeLessThanOrEqual(
          field.y + field.height + 0.1,
        );
      }
      await capture(page, "memory");
    });

    test("直接出社會顯示打工族立繪，保留角色設定與畢業生預設值", async ({
      page,
    }) => {
      await page.goto("/", { waitUntil: "commit" });
      await expect(button(page, "從頭開始")).toBeVisible({ timeout: 60_000 });
      await button(page, "直接出社會").click();
      await page.getByLabel("女主角").check();
      await page.getByLabel("名字").fill("小晴");
      for (const gender of ["boy", "girl"]) {
        const image = page.locator(
          `.hero-options label:has(input[value="${gender}"]) img`,
        );
        await expect(image).toBeVisible();
        await image.evaluate((img: HTMLImageElement) => img.decode());
        await expect(image).toHaveAttribute(
          "src",
          new RegExp(`/jobs/parttime/${gender}-stand\\.webp`),
        );
        await expect(image).toHaveCSS("object-fit", "contain");
      }
      const month = page.getByLabel("出生月份");
      const day = page.getByLabel("出生日期");
      const blood = page.getByLabel("血型");
      await expect(month).toHaveValue("3");
      await expect(day).toHaveValue("21");
      await expect(blood).toHaveValue("A");
      await expect(page.getByLabel("出生季節")).toHaveText("春季");
      await month.selectOption("7");
      await expect(page.getByLabel("出生季節")).toHaveText("夏季");
      await expect(page.getByLabel("星座")).toHaveText("巨蟹座");
      await day.selectOption("23");
      await expect(page.getByLabel("星座")).toHaveText("獅子座");
      await blood.selectOption("AB");
      await fit(page, button(page, "開始"));
      await capture(page, "direct-city-form");
      await button(page, "開始").click();
      await confirmStarterCards(page);
      await button(dialog(page), "確定").click();
      await expect(
        page.getByRole("heading", { name: "晨曦市棋盤" }),
      ).toBeVisible();
      await expect(page.locator(".hud-stat .hud-value")).toHaveText([
        "300",
        "300",
        "300",
        "300",
      ]);
      await expect(page.locator(".hud-cash")).toContainText("30,000");
      expect(await read(page)).toMatchObject({
        stage: "chenxi",
        education: "university",
        major: "business",
        partner: null,
        spouse: null,
        storyFragments: [],
        birthday: { month: 7, day: 23 },
        zodiac: "獅子",
        bloodType: "AB",
        season: "夏季",
        chenxiStart: { major: "business" },
      });
      await capture(page, "direct-city-board");
    });

    test("舊大學存檔超過二十回合直接進畢業", async ({ page }) => {
      await load(page, school("university", { turn: 39 }));
      await button(page, "繼續前進").click();
      await expect(
        page.getByRole("heading", { name: "大學畢業", exact: true }),
      ).toBeVisible();
    });

    for (const gender of ["boy", "girl"] as const) {
      test(`主線故事立繪及背景 ${gender}`, async ({ page }) => {
        await page.goto("/", { waitUntil: "commit" });
        await expect(button(page, "從頭開始")).toBeVisible({ timeout: 60_000 });
        const expected = [
          ["story_home", "grandpa_elem_postcard"],
          ["story_postmark", "hero:junior_magnifier"],
          [null, "grandpa_elem_trace"],
          ["story_bow", null],
          ["story_mailbox", "hero:junior_returned"],
          ["story_frontdoor", "grandpa_high_welcome"],
          [null, "hero:high_bento"],
          ["story_postoffice_rain", "grandpa_high_wet"],
          [null, "hero:high_tear", "grandpa_high"],
          [null, "grandpa_high_paper"],
          [null, "grandpa_high_egg"],
          [null, "grandpa_uni_hospital"],
          [null, "hero:uni_tinbox"],
          [null, "hero:uni_sheets"],
          [null, "hero:uni_letters", "detective_lin"],
          ["graduation_nograndpa", null],
        ];
        for (const [index, fragment] of story.entries()) {
          await page.evaluate(
            async ({ fragment, gender, path }) => {
              const { showStoryFragment } = await import(path);
              void showStoryFragment(fragment, gender);
            },
            { fragment, gender, path: "/src/story-view.ts" },
          );
          const scene = dialog(page).locator(".story-stage");
          if (index === 0) {
            const father = scene.locator(".event-npc");
            await expect(father).toHaveAttribute("src", /father_stand\.webp/);
            await expect(father).toHaveCSS("object-fit", "contain");
            await fit(page, father);
            await capture(page, `father-${gender}`);
            await button(dialog(page), "下一頁").click();
          }
          const [bg, figure, second] = expected[index];
          const background = scene.locator("img.event-background");
          if (bg === "graduation_nograndpa") {
            const size = viewport.width === 390 ? "portrait" : "1280";
            const sex = gender === "boy" ? "male" : "female";
            await expect
              .poll(() =>
                background.evaluate((img: HTMLImageElement) => img.currentSrc),
              )
              .toContain(`${bg}_${sex}_${size}.jpg`);
          } else if (fragment.scene === "worldmap") {
            const size = viewport.width === 390 ? "portrait" : "1280";
            await expect
              .poll(() =>
                background.evaluate((img: HTMLImageElement) => img.currentSrc),
              )
              .toContain(`cg_world_map_${size}.jpg`);
          } else {
            await expect(background).toHaveAttribute(
              "src",
              new RegExp(`event_${bg ?? fragment.scene}_final\\.jpg`),
            );
          }
          const main = scene.locator(".event-npc:not(.story-secondary)");
          if (figure) {
            const id = figure.replace("hero:", `hero_${gender}_`);
            await expect(main).toHaveAttribute(
              "src",
              new RegExp(`/${id}\\.webp`),
            );
            await expect(main).toHaveCSS("object-fit", "contain");
            await fit(page, main);
          } else await expect(main).toHaveCount(0);
          const extra = scene.locator(".story-secondary");
          if (second) {
            await expect(extra).toHaveAttribute(
              "src",
              new RegExp(`/${second}\\.webp`),
            );
            await expect(extra).toHaveCSS("opacity", "0.75");
            await expect(extra).toHaveCSS("object-fit", "contain");
            await fit(page, extra);
          } else await expect(extra).toHaveCount(0);
          await fit(page, button(dialog(page), "繼續"));
          await capture(page, `${fragment.id}-${gender}`);
          await button(dialog(page), "繼續").click();
          await expect(dialog(page)).toHaveCount(0);
        }
      });
    }

    test("高中第 16 回直接維持棋盤與原有紀錄", async ({ page }) => {
      await load(
        page,
        school("high", {
          turn: 16,
          competitions: [
            {
              stage: "high",
              matchNumber: 1,
              event: "style",
              score: 350,
              rank: 1,
            },
          ],
        }),
      );
      await expect(roll(page)).toBeEnabled();
      await expect(page.locator(".hud-turn dd")).toHaveText("17 ／ 25");
      await expect(dialog(page)).toHaveCount(0);
    });
  });
}

test("直接出社會立繪載入失敗時使用原本的國中立繪", async ({ page }) => {
  await page.goto("/");
  await page.route("**/jobs/parttime/boy-stand.webp*", (route) =>
    route.abort(),
  );
  await button(page, "直接出社會").click();
  const boy = page.locator(".hero-options label:has(input[value=boy]) img");
  await expect(boy).toHaveAttribute(
    "src",
    /hero_boy_junior_final-portrait\.jpg/,
  );
  await boy.evaluate((img: HTMLImageElement) => img.decode());
});
