import { expect, test, type Page } from "@playwright/test";
import {
  button,
  cityParty,
  dialog,
  load,
  roll,
  saved,
} from "./chenxi-beasts-party-fixtures";
import { jumpPolishTile, noHorizontalOverflow } from "./polish-fixtures";

const viewports = [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
];

async function shot(page: Page, name: string) {
  await page.screenshot({
    path: `/opt/cursor/artifacts/${name}-${page.viewportSize()!.width}x${page.viewportSize()!.height}.png`,
    fullPage: true,
  });
}

for (const viewport of viewports) {
  test.describe(`${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, hasTouch: viewport.width < viewport.height });

    test("投資駐守靈獸", async ({ page }) => {
      const save = cityParty([12, 8]);
      save.cash = 200_000;
      save.chenxi.story.awakened = true;
      save.chenxi.districts[1] = {
        owner: "player",
        level: 1,
        invested: 20000,
      };
      save.chenxi.economy.lots[1] = {
        id: "b3",
        species: "qinglv",
        level: 5,
        xp: 0,
        owner: "player",
        invested: 0,
      };
      save.chenxi.beastSeq = 3;
      await load(page, save);
      await jumpPolishTile(page, 1);
      await button(dialog(page, "派駐靈獸・晨光西町一"), "不換").click();
      const invest = dialog(page, "投資駐守靈獸");
      await expect(invest).toContainText("投資駐守靈獸");
      await noHorizontalOverflow(invest);
      await shot(page, "invest-station");
      await button(invest, "投資駐守靈獸").click();
      await button(dialog(page, "投資完成"), "確定").click();
      await button(page.locator(".board-dialog[open]"), "放棄").click();
      await expect(roll(page)).toBeEnabled();
      expect((await saved(page)).chenxi.economy.lots[1]).toMatchObject({
        level: 7,
        invested: 4000,
      });
    });

    test("免費佔領並派駐靈獸", async ({ page }) => {
      const occupy = cityParty([12, 8]);
      occupy.cash = 0;
      occupy.chenxi.story.awakened = true;
      occupy.chenxi.clearedGuardians = [4];
      await load(page, occupy);
      await jumpPolishTile(page, 4);
      const choice = dialog(page, "晨光西町二");
      await expect(button(choice, "免費佔領並派駐靈獸")).toBeVisible();
      await noHorizontalOverflow(choice);
      await shot(page, "free-occupy");
      await button(choice, "免費佔領並派駐靈獸").click();
      await dialog(page, "派駐靈獸・晨光西町二")
        .getByRole("button", { name: /Lv8・隊伍/ })
        .click();
      await expect(roll(page)).toBeEnabled();
      const occupied = await saved(page);
      expect(occupied.cash).toBe(0);
      expect(occupied.chenxi.districts[4]).toEqual({
        owner: "player",
        level: 1,
        invested: 20000,
      });
      expect(occupied.chenxi.economy.lots[4].owner).toBe("player");
    });

    test("集齊街區後興建招牌店", async ({ page }) => {
      const chain = cityParty([12, 8]);
      chain.cash = 200_000;
      chain.chenxi.story.awakened = true;
      for (const tile of [1, 4, 7])
        chain.chenxi.districts[tile] = {
          owner: "player",
          level: 1,
          invested: 20000,
        };
      await load(page, chain);
      await jumpPolishTile(page, 7);
      await button(dialog(page, "派駐靈獸・晨光西町三"), "不換").click();
      const shop = dialog(page, "晨光西町・招牌店");
      await expect(shop).toContainText("興建招牌店");
      await noHorizontalOverflow(shop);
      await shot(page, "signboard-offer");
      await button(shop, "興建招牌店").click();
      await button(dialog(page, "晨光西町・招牌店"), "確定").click();
      await button(page.locator(".board-dialog[open]"), "放棄").click();
      await expect(roll(page)).toBeEnabled();
      expect((await saved(page)).chenxi.economy.signboards["晨光西町"]).toEqual(
        { owner: "player", invested: 20000 },
      );
      await expect(page.locator('.board-tile[data-tile="7"]')).toHaveAttribute(
        "data-signboard",
        "player",
      );
      await shot(page, "signboard-board");
    });
  });
}
