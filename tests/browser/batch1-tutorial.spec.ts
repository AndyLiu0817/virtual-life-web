import { expect, test, type Locator, type Page } from "@playwright/test";
import { beastProfile, testBeast, withLead } from "../beast-fixtures";
import { bossFixture } from "../boss-fixtures";
import { chenxiBoard } from "../../src/data/chenxi-board";
import { chooseClub } from "../../src/game/clubs";
import { createSave, tutorialDefaults, type Save } from "../../src/game/saves";
import { noHorizontalOverflow, startPolishBoss } from "./polish-fixtures";

const slot = "virtual-life-web:v3:slot:0";
const button = (parent: Page | Locator, name: string) =>
  parent.getByRole("button", { name, exact: true });
const dialog = (page: Page, name: string) =>
  page.getByRole("dialog", { name, exact: true });
const roll = (page: Page) => page.locator("#roll");
const prompt = (page: Page) => page.locator(".board-dialog[open]");
const saved = (page: Page): Promise<Save> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), slot);
const tile = (kind: string) =>
  chenxiBoard.tiles.findIndex((entry) => entry.kind === kind);
const city = (): Save => {
  const save = bossFixture(30, "shuoxin");
  return {
    ...save,
    cash: 70_000,
    chenxi: { ...save.chenxi, hand: ["power", "firstaid", "combo"] },
  };
};

async function capture(page: Page, scene: string) {
  const folder = process.env.BATCH1_SCREENSHOTS;
  if (!folder) return;
  const { width, height } = page.viewportSize()!;
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.querySelectorAll("img"), (img) =>
        img.decode().catch(() => {}),
      ),
    );
  });
  await page.screenshot({
    path: `${folder}/${width}x${height}-${scene}.jpg`,
    quality: 87,
  });
}

async function resume(page: Page) {
  await button(page, "繼續遊戲").click();
  await page.locator("#use-0").click();
  await expect(roll(page)).toBeEnabled();
}

async function openGame(page: Page, save?: Save, debug = false) {
  await page.addInitScript(
    ({ slot, save }) => {
      Math.random = () => 0;
      if (save && !localStorage.getItem(slot))
        localStorage.setItem(slot, JSON.stringify(save));
    },
    { slot, save },
  );
  await page.goto(debug ? "/?debug=chenxi" : "/");
  if (save) await resume(page);
}

async function jump(page: Page, kind: string | number) {
  await expect(roll(page)).toBeEnabled();
  await page.evaluate(
    (id) => {
      void (
        window as unknown as { __chenxiJump(tile: number): Promise<void> }
      ).__chenxiJump(id);
    },
    typeof kind === "number" ? kind : tile(kind),
  );
}

async function menu(page: Page, id: string) {
  const item = page.locator(id);
  if (!(await item.isVisible()))
    await page.locator("[aria-controls=hud-menu]:visible").first().click();
  await item.click();
}

async function acknowledge(page: Page, name: string) {
  const guide = dialog(page, name);
  await noHorizontalOverflow(guide);
  await expect(guide).toBeInViewport({ ratio: 1 });
  const confirm = button(guide, "知道了");
  expect((await confirm.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await confirm.click();
}

async function resetTutorial(page: Page) {
  await menu(page, "#board-audio");
  const settings = dialog(page, "音訊設定");
  await button(settings, "重看教學").click();
  await expect(button(settings, "已重設教學")).toBeDisabled();
  expect((await saved(page)).tutorial).toEqual(tutorialDefaults());
  await expect(settings).toBeHidden();
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test.describe(`第一批修正 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, reducedMotion: "reduce" });
    test.describe.configure({ mode: "parallel", timeout: 120_000 });

    test("新人生依序顯示擲骰、四維和岔路，讀檔後保留已看旗標", async ({
      page,
    }) => {
      await openGame(page);
      await expect(button(page, "從頭開始")).toBeVisible();
      await expect(page.locator("#temp-chenxi")).toHaveCount(0);
      await capture(page, "title");
      await page.locator(".title-extras summary").click();
      await button(page, "音訊設定").click();
      await expect(button(page, "重看教學")).toHaveCount(0);
      await button(page, "關閉").click();
      await button(page, "從頭開始").click();
      await page.getByText("女主角", { exact: true }).click();
      await page.getByLabel("名字").fill("小晴");
      await page.getByLabel("出生月份").selectOption("5");
      await page.getByLabel("出生日期").selectOption("13");
      await page.getByLabel("血型").selectOption("A");
      await button(page, "查看開局結果").click();
      await button(page, "確認開局").click();
      await button(page, "下一頁").click();
      await button(page, "繼續").click();
      await page.getByRole("button", { name: /研習社/ }).click();

      await expect(dialog(page, "擲骰出發")).toBeVisible();
      await capture(page, "dice-guide");
      await acknowledge(page, "擲骰出發");
      await roll(page).click();
      await button(prompt(page), "確定").click();
      await button(page.locator(".story-dialog[open]"), "繼續").click();
      const stats = dialog(page, "看看你的四維");
      await expect(stats).toBeVisible();
      await capture(page, "stats-guide");
      await button(stats, "知道了").focus();
      await page.keyboard.press("Escape");
      await expect(stats).toHaveCount(0);

      const checkpoint = {
        ...(await saved(page)),
        boardTile: 3,
        previousTile: 2,
      };
      await page.evaluate(
        ({ slot, checkpoint }) => {
          localStorage.setItem(slot, JSON.stringify(checkpoint));
        },
        { slot, checkpoint },
      );
      await page.reload();
      await resume(page);
      await expect(page.locator(".school-tutorial")).toHaveCount(0);
      await roll(page).click();
      await button(prompt(page), "確定").click();
      await expect(dialog(page, "岔路怎麼選")).toBeVisible();
      await capture(page, "fork-guide");
      await page.getByRole("button", { name: /^沿外圈/ }).click();
      await expect(dialog(page, "岔路怎麼選")).toHaveCount(0);
      await expect(roll(page)).toBeEnabled();
      expect((await saved(page)).tutorial).toMatchObject({
        dice: true,
        stats: true,
        fork: true,
      });
      await page.reload();
      await resume(page);
      await expect(page.locator(".school-tutorial")).toHaveCount(0);
      await resetTutorial(page);
      await expect(dialog(page, "擲骰出發")).toBeVisible();
    });

    test("可直接擲骰，略過後重載與較晚的岔路也保持略過", async ({ page }) => {
      const initial = chooseClub(createSave(beastProfile), "junior", "study");
      await openGame(page, {
        ...initial,
        boardTile: 3,
        previousTile: 2,
        turn: 2,
      });
      await expect(dialog(page, "擲骰出發")).toBeVisible();
      await roll(page).click();
      await button(prompt(page), "確定").click();
      await expect(dialog(page, "擲骰出發")).toHaveCount(0);
      const fork = dialog(page, "岔路怎麼選");
      await button(fork, "全部跳過").click();
      await page.getByRole("button", { name: /^沿外圈/ }).click();
      await expect(roll(page)).toBeEnabled();
      const checkpoint = {
        ...(await saved(page)),
        boardTile: 3,
        previousTile: 2,
        nextTile: null,
      };
      expect(checkpoint.tutorial).toMatchObject({ skipped: true, dice: true });
      await page.evaluate(
        ({ slot, checkpoint }) =>
          localStorage.setItem(slot, JSON.stringify(checkpoint)),
        { slot, checkpoint },
      );
      await page.reload();
      await resume(page);
      await roll(page).click();
      await button(prompt(page), "確定").click();
      await expect(page.getByRole("button", { name: /^沿外圈/ })).toBeVisible();
      await expect(page.locator(".school-tutorial")).toHaveCount(0);
    });

    test("晨曦市六項解說只看一次，略過國中教學後仍然顯示", async ({ page }) => {
      const save = city();
      save.tutorial.skipped = true;
      save.chenxi.districts[4] = { owner: "player", level: 1, invested: 20000 };
      await openGame(page, save, true);
      const sections = [
        {
          title: "職業與轉職",
          kind: "job",
          finish: async () => {
            await button(prompt(page), "不轉職、看升遷").click();
            await button(prompt(page), "確定").click();
          },
        },
        {
          title: "街區",
          kind: "district",
          finish: async (first: boolean) => {
            if (first) {
              await button(dialog(page, "晨光西町一"), "挑戰守衛靈獸").click();
              await button(prompt(page), "自動戰鬥").click();
              const result = page.locator(".battle-result");
              await expect(result).toContainText("戰鬥勝利");
              await button(result, "確定").click();
              await button(dialog(page, "擊敗守衛靈獸！"), "確定").click();
              expect((await saved(page)).tutorial.cityDistrict).toBe(true);
            }
            await button(prompt(page), "放棄").click();
          },
        },
        {
          title: "派駐靈獸",
          kind: 4,
          finish: async () => {
            await button(dialog(page, "派駐靈獸・晨光西町二"), "不換").click();
            await button(prompt(page), "放棄").click();
          },
        },
        {
          title: "地圖卡",
          open: () => menu(page, "#map-hand"),
          finish: async () => {
            await button(dialog(page, "地圖卡手牌"), "關閉").click();
          },
        },
        {
          title: "股票",
          open: () => menu(page, "#chenxi-stocks"),
          finish: async () => {
            await button(dialog(page, "晨曦股市"), "關閉").click();
          },
        },
        {
          title: "卡片戰鬥",
          kind: "battle",
          finish: async () => {
            await button(prompt(page), "親自戰鬥").click();
            const actions = page.locator(".battle-actions");
            const play = actions.locator('[data-battle-action="play"]');
            await expect(play).toBeDisabled();
            await expect(play).toHaveCSS("color", "rgb(50, 35, 26)");
            await expect(play).toHaveCSS(
              "border-top",
              "3px solid rgb(196, 132, 31)",
            );
            await expect(play).toHaveCSS(
              "background-image",
              "linear-gradient(rgb(255, 244, 196), rgb(238, 183, 94))",
            );
            await expect(actions.locator(".battle-combo")).toHaveCSS(
              "background-image",
              "linear-gradient(rgb(251, 241, 216), rgb(239, 220, 180))",
            );
            await expect(actions.locator(".battle-combo")).toHaveCSS(
              "border-top",
              "2px solid rgb(138, 90, 43)",
            );
            for (const label of ["道具", "自動結束"])
              await expect(button(actions, label)).toHaveCSS(
                "border-radius",
                "8px",
              );
            await expect(actions).toBeInViewport({ ratio: 1 });
            await noHorizontalOverflow(page.locator(".battle-view"));
            await page
              .locator('.battle-view [data-battle-action="card-0"]')
              .click();
            await expect(play).toBeEnabled();
            await capture(page, "battle-controls");
            await button(actions, "自動結束").click();
            await button(page.locator(".battle-result"), "確定").click();
          },
        },
      ];
      for (const [index, section] of sections.entries()) {
        const activate = section.open ?? (() => jump(page, section.kind!));
        await activate();
        await expect(dialog(page, section.title)).toBeVisible();
        if (section.kind === 4)
          await expect(dialog(page, section.title)).toContainText(
            /買下或停在自己的街區時，可以派一隻靈獸駐守，也能花錢投資讓駐守靈獸升級/,
          );
        await capture(page, `city-guide-${index + 1}`);
        await acknowledge(page, section.title);
        await section.finish(true);
        await expect(roll(page)).toBeEnabled();
        await activate();
        await section.finish(false);
        await expect(dialog(page, section.title)).toHaveCount(0);
        await expect(roll(page)).toBeEnabled();
      }
      expect((await saved(page)).tutorial).toMatchObject({
        cityJob: true,
        cityBattle: true,
        cityLot: true,
        cityDistrict: true,
        cityMapCard: true,
        cityStock: true,
      });
      await page.reload();
      await resume(page);
      await menu(page, "#map-hand");
      await button(dialog(page, "地圖卡手牌"), "關閉").click();
      await expect(dialog(page, "地圖卡")).toHaveCount(0);
      await resetTutorial(page);
      await menu(page, "#map-hand");
      await acknowledge(page, "地圖卡");
      await button(dialog(page, "地圖卡手牌"), "關閉").click();
    });

    test("打工族可用專屬頭像轉職，且沒有其他門檻達標時可查看數值缺口", async ({
      page,
    }) => {
      await openGame(page, { ...city(), ending: "universityExamFail" }, true);
      await jump(page, "job");
      await acknowledge(page, "職業與轉職");
      await button(prompt(page), "轉職").click();
      const fallback = button(prompt(page), "打工族");
      await expect(fallback.locator("img")).toHaveAttribute(
        "src",
        /\/jobs\/parttime\//,
      );
      await capture(page, "parttime-portrait");
      await fallback.click();
      await prompt(page).locator("[data-confirm]").click();
      await expect(prompt(page)).toContainText("轉職成功・打工族");
      await expect(prompt(page).locator("img")).toHaveAttribute(
        "src",
        /\/jobs\/parttime\//,
      );
      await button(prompt(page), "確定").click();
      await expect(
        page.locator('.board-pawn image[visibility="visible"]'),
      ).toHaveAttribute("href", /\/jobs\/parttime\//);
      await capture(page, "parttime-pawn");
      await jump(page, "job");
      await button(prompt(page), "轉職").click();
      await expect(prompt(page)).toContainText("目前沒有其他可轉的職業。");
      await expect(prompt(page).locator('[data-job="保全"]')).toContainText(
        `還差 ${250 - city().stats.morality}`,
      );
      await expect(prompt(page).locator("[data-confirm]")).toHaveCount(0);
      await capture(page, "no-options");
    });

    test("經過起點閃光結束後的內距與減少動態效果模式一致", async ({ page }) => {
      const initial = withLead(
        { ...city(), boardTile: 47, previousTile: 46 },
        testBeast("shuoxin", 8),
      );
      await openGame(page, initial, true);
      const original = await saved(page);
      let inset: number | undefined;
      for (const reducedMotion of ["no-preference", "reduce"] as const) {
        await page.emulateMedia({ reducedMotion });
        const level = dialog(page, "靈獸升級");
        await roll(page).click();
        await expect(level).toContainText("經過起點");
        if (reducedMotion === "no-preference") {
          const sparkle = level.locator(".beast-levelup-sparkle");
          await expect(sparkle).toHaveCSS(
            "background-image",
            /levelup_sparkle/,
          );
          await expect(sparkle).toHaveCSS("opacity", "0");
        }
        const top = await level.evaluate((element) => {
          const copy = element.querySelector(".beast-levelup-copy")!;
          const style = getComputedStyle(element);
          const distance =
            copy.getBoundingClientRect().top -
            element.getBoundingClientRect().top;
          return (
            distance -
            parseFloat(style.paddingTop) -
            parseFloat(style.borderTopWidth)
          );
        });
        expect(Math.abs(top)).toBeLessThan(2);
        if (inset === undefined) {
          inset = top;
          await capture(page, "pass-start");
          await page.evaluate(
            ({ slot, original }) =>
              localStorage.setItem(slot, JSON.stringify(original)),
            { slot, original },
          );
          await page.reload();
          await resume(page);
        } else expect(top).toBeCloseTo(inset);
      }
    });

    test("魔王戰保留原本的操作區", async ({ page }) => {
      await openGame(page, city(), true);
      await startPolishBoss(page);
      await expect(page.locator(".hunter-controls")).toBeVisible();
      await expect(page.locator(".battle-actions")).toHaveCount(0);
      await capture(page, "boss-controls");
    });
  });
}
