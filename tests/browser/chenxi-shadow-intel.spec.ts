import { experiencedCity } from "./tutorial-fixtures";
import { expect, test, type Page } from "@playwright/test";
import { chenxiMetro } from "../../src/data/chenxi-rival";
import { createSave, type Save } from "../../src/game/saves";

const slot = "virtual-life-web:v3:slot:0";
const city = experiencedCity({
  ...createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
  cash: 70000,
});

function ready(patch: Partial<Save> = {}): Save {
  const save = structuredClone(city);
  save.chenxi.introSeen = true;
  save.chenxi.story.shadowIntroSeen = true;
  save.chenxi.story.awakened = true;
  save.chenxi.beast = { id: "b1", species: "shuoxin", level: 1, xp: 0 };
  save.chenxi.party = [{ id: "b1", species: "shuoxin", level: 1, xp: 0 }];
  save.chenxi.beastSeq = 1;
  save.chenxi.shadow.active = true;
  save.chenxi.shadow.personality = "land";
  save.chenxi.shadow.cash = 40000;
  save.chenxi.shadow.mapHand = ["audit", "shield"];
  save.chenxi.stocks.lastTickTurn = save.turn;
  save.chenxi.stocks.lastNewsTurn = save.turn;
  save.turn = 8;
  Object.assign(save, patch);
  return save;
}

async function load(page: Page, save: Save, random = 0.9) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(
    ({ key, save, random }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(save));
      Math.random = () => random;
    },
    { key: slot, save, random },
  );
  await page.goto("/?debug=chenxi");
  await page.getByRole("button", { name: "繼續遊戲" }).click();
  await page.locator("#use-0").click();
  await expect(page.locator("#roll")).toBeEnabled();
}

async function openMenu(page: Page) {
  const trigger = page.locator("[aria-controls=hud-menu]:visible").first();
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
}

async function saved(page: Page): Promise<Save> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), slot);
}

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
] as const) {
  const size = `${viewport.width}x${viewport.height}`;
  test.describe(`影的情報與捷運 ${size}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 700 });

    async function capture(page: Page, name: string) {
      const folder =
        process.env.CHENXI_INTEL_SCREENSHOTS ?? "/opt/cursor/artifacts";
      await page.screenshot({
        path: `${folder}/${name}-${size}.png`,
        animations: "disabled",
      });
    }

    test("HUD 顯示影的意圖，檔案隱藏手牌", async ({ page }) => {
      await load(page, ready());
      await expect(page.locator(".chenxi-shadow-intent")).toHaveText(
        "影的意圖：影正盯著商業區",
      );
      await capture(page, "01-intent");
      await openMenu(page);
      await page.getByRole("button", { name: "影的檔案", exact: true }).click();
      const dossier = page.getByRole("dialog", { name: "影的檔案" });
      await expect(dossier).toContainText("現金");
      await expect(dossier).toContainText("職業");
      await expect(dossier).toContainText("地圖手牌 2 張（未公開）");
      await expect(dossier).not.toContainText("查稅");
      await capture(page, "02-dossier-hidden");
      await dossier.getByRole("button", { name: "關閉" }).click();
    });

    test("徵信偵探可在檔案看到影的手牌", async ({ page }) => {
      const save = ready();
      save.chenxi.job = "徵信偵探";
      save.chenxi.jobLevel = 1;
      await load(page, save);
      await openMenu(page);
      await page.getByRole("button", { name: "影的檔案", exact: true }).click();
      const dossier = page.getByRole("dialog", { name: "影的檔案" });
      await expect(dossier).toContainText("查稅");
      await expect(dossier).toContainText("防護罩");
      await capture(page, "03-dossier-revealed");
    });

    test("捷運付費後可前往街區，抵達不觸發購地", async ({ page }) => {
      const save = ready({ boardTile: 7, previousTile: 6 });
      await load(page, save, 0);
      await page.locator("#roll").click();
      const metro = page.getByRole("dialog", { name: "西町站" });
      await expect(metro).toBeVisible();
      await expect(metro).toContainText("抵達後不會觸發該格事件");
      await expect(
        metro.getByRole("button", { name: "留在本站" }),
      ).toBeVisible();
      await capture(page, "04-metro");
      await metro
        .getByRole("button", { name: /天星商圈三/ })
        .scrollIntoViewIfNeeded();
      await expect(
        metro.getByRole("button", { name: /天星商圈三/ }),
      ).toBeVisible();
      await metro.getByRole("button", { name: /天星商圈一/ }).click();
      await expect.poll(async () => (await saved(page)).boardTile).toBe(38);
      expect((await saved(page)).cash).toBe(save.cash - chenxiMetro.fare);
      expect((await saved(page)).chenxi.districts[38]).toBeUndefined();
      await expect(page.locator(".board-dialog[open]")).toHaveCount(0);
    });

    test("回合結束會跳出不阻擋的股市快訊", async ({ page }) => {
      const save = ready({ boardTile: 7, previousTile: 6 });
      save.chenxi.stocks.lastNewsTurn = save.turn - 4;
      await load(page, save, 0);
      await page.locator("#roll").click();
      await page
        .getByRole("dialog", { name: "西町站" })
        .getByRole("button", { name: "留在本站" })
        .click();
      const news = page.locator(".chenxi-stock-news");
      await expect(news).toBeVisible({ timeout: 15000 });
      await expect(news).toContainText("股市快訊");
      await expect(page.locator("#roll")).toBeEnabled();
      await capture(page, "05-stock-news");
      const after = await saved(page);
      expect(after.chenxi.stocks.lastNewsTurn).toBe(after.turn);
    });
  });
}
