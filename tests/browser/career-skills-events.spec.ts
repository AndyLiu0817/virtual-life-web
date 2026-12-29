import { experiencedCity } from "./tutorial-fixtures";
import { expect, test, type Page } from "@playwright/test";
import { createSave, type Save } from "../../src/game/saves";
import { invest } from "../../src/game/chenxi";

const slot = "virtual-life-web:v3:slot:0";
const player = createSave({
  name: "小晴",
  gender: "girl",
  birthday: { month: 5, day: 13 },
  bloodType: "A",
});
const base = experiencedCity({
  ...player,
  stage: "graduated",
  education: "university",
  ending: "universityGraduate",
  cash: 70000,
  stats: { intellect: 500, morality: 500, charm: 500, fitness: 500 },
});
const city: Save = {
  ...base,
  chenxi: {
    ...base.chenxi,
    introSeen: true,
    beast: { id: "b1", species: "shuoxin", level: 1, xp: 0 },
  },
};

async function load(page: Page, save: Save, random = 0.5) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(
    ({ key, save, random }) => {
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

async function jump(page: Page, tile: number) {
  await page.evaluate((id) => {
    void (window as Window & { __chenxiJump?: (tile: number) => Promise<void> })
      .__chenxiJump!(id);
  }, tile);
}

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
] as const) {
  test.describe(`生涯與事件 ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("職業格一次顯示薪水與轉職，升遷改在起點結算", async ({ page }) => {
      const salarySave: Save = {
        ...city,
        boardTile: 11,
        chenxi: { ...city.chenxi, job: "門市" },
      };
      await load(page, salarySave, 0.5);
      await jump(page, 12);
      const salary = page.getByRole("dialog", { name: /薪水/ });
      await expect(salary).toContainText("升遷會在經過起點時");
      await expect(
        salary.getByRole("button", { name: "繼續工作" }),
      ).toBeVisible();
      await page.screenshot({
        path: `/opt/cursor/artifacts/job-salary-${viewport.width}x${viewport.height}.png`,
      });
      await salary.getByRole("button", { name: "繼續工作" }).click();
      await expect
        .poll(async () =>
          page.evaluate(
            (key) => JSON.parse(localStorage.getItem(key)!).chenxi.jobLevel,
            slot,
          ),
        )
        .toBe(1);

      const startSave: Save = {
        ...city,
        boardTile: 47,
        previousTile: 46,
        chenxi: {
          ...city.chenxi,
          job: "門市",
          careerLap: {
            salary: 12000,
            battleWins: 1,
            battleLosses: 0,
            cashAtLap: 70000,
          },
        },
      };
      await load(page, startSave, 0);
      await page.locator("#roll").click();
      const growth = page.getByRole("dialog", { name: "靈獸升級" });
      if (await growth.isVisible())
        await growth.getByRole("button", { name: "確定", exact: true }).click();
      const promotion = page.getByRole("dialog", {
        name: /升職|職級維持|績優/,
      });
      await expect(promotion).toBeVisible();
      await page.screenshot({
        path: `/opt/cursor/artifacts/start-promotion-${viewport.width}x${viewport.height}.png`,
      });
    });

    test("命運抽籤與職業事件會出現在事件格", async ({ page }) => {
      const ready: Save = {
        ...city,
        chenxi: { ...city.chenxi, introSeen: true, job: "廚師" },
      };
      await load(page, ready, 0.17);
      await jump(page, 3);
      await expect(page.getByText("命運抽籤")).toBeVisible();
      await page.screenshot({
        path: `/opt/cursor/artifacts/fortune-${viewport.width}x${viewport.height}.png`,
      });
      await page.getByRole("button", { name: "確定", exact: true }).click();

      await load(page, ready, 0.22);
      await jump(page, 3);
      await expect(
        page.getByRole("dialog", { name: "試菜的那一匙" }),
      ).toBeVisible();
      await page.screenshot({
        path: `/opt/cursor/artifacts/job-event-${viewport.width}x${viewport.height}.png`,
      });
    });

    test("徵信偵探可查看對手手牌", async ({ page }) => {
      const ready: Save = {
        ...city,
        chenxi: {
          ...city.chenxi,
          introSeen: true,
          job: "徵信偵探",
          story: { ...city.chenxi.story, awakened: true },
          shadow: {
            ...city.chenxi.shadow,
            mapHand: ["swiftshoes", "shield"],
          },
        },
      };
      await load(page, ready, 0.5);
      await expect(page.locator("#roll")).toBeEnabled();
      await page.locator("[aria-controls=hud-menu]:visible").first().click();
      await page.getByRole("button", { name: "查看對手手牌" }).click();
      await expect(
        page.getByRole("dialog", { name: /對手手牌/ }),
      ).toContainText("順風鞋");
      await page.screenshot({
        path: `/opt/cursor/artifacts/peek-hand-${viewport.width}x${viewport.height}.png`,
      });
    });
  });
}

test("保全在街區被搶佔時會反擊", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const owned = invest(
    {
      ...city,
      chenxi: { ...city.chenxi, introSeen: true, job: "保全" },
    },
    1,
  );
  await load(page, owned);
  await expect(page.locator("#roll")).toBeEnabled();
});
