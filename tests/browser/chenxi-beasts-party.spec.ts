import { expect, test } from "@playwright/test";
import { testBeast } from "../beast-fixtures";
import {
  button,
  capture,
  cityParty,
  dialog,
  fight,
  fits,
  load,
  meetShadow,
  menu,
  openHud,
  result,
  resume,
  roll,
  saved,
  screenshot,
} from "./chenxi-beasts-party-fixtures";

test.describe.configure({ mode: "parallel" });

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
  { width: 360, height: 780 },
]) {
  test.describe(`晨曦市靈獸 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, hasTouch: viewport.width < 700 });

    test("自動戰鬥後收服同種個體、儲存並保留主力", async ({ page }) => {
      const errors: string[] = [];
      const captureAudioRequests: string[] = [];
      page.on("request", (request) => {
        if (request.url().includes("sfx_capture_"))
          captureAudioRequests.push(request.url());
      });
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (
          message.type() === "error" &&
          !message.location().url.endsWith("/favicon.ico")
        )
          errors.push(`${message.location().url}: ${message.text()}`);
      });
      const initial = cityParty();
      await load(page, initial);
      await fight(page, "shuoxin");
      await button(result(page), "確定").click();
      const prompt = capture(page);
      await expect(prompt).toContainText("發現可以收服的靈獸");
      await expect(prompt).toContainText("爍芯 Lv1");
      await expect(prompt).toContainText("收服機率 30%");
      await expect(prompt).toContainText("隊伍 1/5");
      await expect(prompt.locator(".beast-capture-portrait img")).toBeVisible();
      await fits(page, prompt);
      for (const name of ["嘗試收服", "放過牠"]) {
        const target = button(prompt, name);
        await expect(target).toBeInViewport({ ratio: 1 });
        expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      await page.keyboard.press("Escape");
      await expect(prompt).toBeVisible();
      await screenshot(page, "capture-prompt");
      await button(prompt, "嘗試收服").click();
      await expect(prompt).toContainText("收服成功！");
      await expect(prompt).toContainText("加入了隊伍（2/5）");
      await expect(prompt.locator(".beast-capture-burst")).toBeVisible();
      await screenshot(page, "capture-success");
      await button(prompt, "確定").click();
      await expect(roll(page)).toBeEnabled();
      const state = (await saved(page)).chenxi;
      expect(state.party).toEqual([
        { ...initial.chenxi.party[0], xp: 13 },
        testBeast("shuoxin", 1, 0, "b2"),
      ]);
      expect(state.beast).toEqual(state.party[0]);
      await page.reload();
      await resume(page);
      await openHud(page, "#chenxi-beast");
      await expect(
        menu(page).getByRole("heading", { name: /爍芯 #1/ }),
      ).toBeVisible();
      await expect(
        menu(page).getByRole("heading", { name: /爍芯 #2/ }),
      ).toBeAttached();
      expect(errors).toEqual([]);
      expect(captureAudioRequests).toEqual([]);
    });

    test("研究員與滿隊提示，失敗／放過不新增個體，成功送靈獸之家", async ({
      page,
    }) => {
      const initial = cityParty([5, 5, 5, 5, 5]);
      initial.chenxi.job = "研究員";
      await load(page, initial);
      const prompt = capture(page);
      await fight(page, "boleng", 0.99);
      await button(result(page), "確定").click();
      await expect(prompt).toContainText("收服機率 40%");
      await expect(prompt).toContainText("研究員加成 +10%");
      await expect(prompt).toContainText("隊伍已滿，收服後會送到靈獸之家");
      await fits(page, prompt);
      await screenshot(page, "capture-full");
      await button(prompt, "嘗試收服").click();
      await expect(prompt).toContainText("沒能收服");
      await expect(prompt.locator(".beast-capture-burst")).toHaveAttribute(
        "data-result",
        "fail",
      );
      await screenshot(page, "capture-fail");
      await button(prompt, "確定").click();
      await expect(roll(page)).toBeEnabled();
      expect((await saved(page)).chenxi.beastSeq).toBe(5);
      await fight(page, "boleng");
      await button(result(page), "確定").click();
      await button(prompt, "放過牠").click();
      await expect(roll(page)).toBeEnabled();
      expect((await saved(page)).chenxi.beastSeq).toBe(5);
      await fight(page, "boleng");
      await button(result(page), "確定").click();
      await button(prompt, "嘗試收服").click();
      await expect(prompt).toContainText("已送到靈獸之家");
      await button(prompt, "確定").click();
      await expect(roll(page)).toBeEnabled();
      const { party, economy } = (await saved(page)).chenxi;
      expect(party).toHaveLength(5);
      expect(economy.beastHouse).toEqual([testBeast("boleng", 1, 0, "b6")]);
    });

    test("從靈獸之家把靈獸加入戰鬥隊伍並在讀檔後保留", async ({ page }) => {
      const initial = cityParty([5]);
      initial.chenxi.beastSeq = 2;
      initial.chenxi.economy.beastHouse = [testBeast("boleng", 7, 4, "b2")];
      await load(page, initial);
      await openHud(page, "#chenxi-beast");
      const screen = menu(page);
      const card = (id: string) => screen.locator(`[data-beast-id="${id}"]`);
      await screen.getByRole("tab", { name: /靈獸之家/ }).click();
      await expect(screen.getByRole("tab", { name: /靈獸之家/ })).toHaveText(
        "靈獸之家（1）",
      );
      const join = button(card("b2"), "加入隊伍");
      await expect(join).toBeEnabled();
      await expect(join).toBeInViewport({ ratio: 1 });
      await join.click();
      await expect(screen.getByRole("tab", { name: /隊伍/ })).toHaveText(
        "隊伍（2/5）",
      );
      await expect(screen.locator("[aria-live]")).toHaveText("波稜 已加入隊伍");
      await screen.getByRole("tab", { name: /隊伍/ }).click();
      await expect(card("b2")).toContainText("波稜");
      expect((await saved(page)).chenxi.party.map(({ id }) => id)).toEqual([
        "b1",
        "b2",
      ]);
      expect((await saved(page)).chenxi.economy.beastHouse).toEqual([]);
      await button(screen, "關閉").click();
      await expect(roll(page)).toBeEnabled();
      await page.reload();
      await resume(page);
      expect((await saved(page)).chenxi.party.map(({ id }) => id)).toEqual([
        "b1",
        "b2",
      ]);
      await fight(page, "nixin");
      await expect(result(page)).toContainText("隊員經驗各 +6");
      await button(result(page), "確定").click();
      await button(capture(page), "放過牠").click();
      await expect(roll(page)).toBeEnabled();
      const afterBattle = (await saved(page)).chenxi;
      expect(afterBattle.party.map(({ id }) => id)).toEqual(["b1", "b2"]);
      expect(afterBattle.party[1]).toMatchObject({
        id: "b2",
        species: "boleng",
        xp: 10,
      });
      await openHud(page, "#chenxi-beast");
      await expect(menu(page).getByRole("tab", { name: /隊伍/ })).toHaveText(
        "隊伍（2/5）",
      );
      await expect(menu(page).locator('[data-beast-id="b2"]')).toContainText(
        "波稜",
      );
    });

    test("隊伍已滿時可從靈獸之家替換隊員加入戰鬥隊伍", async ({ page }) => {
      const initial = cityParty([5, 5, 5, 5, 5]);
      initial.chenxi.beastSeq = 6;
      initial.chenxi.economy.beastHouse = [testBeast("boleng", 7, 4, "b6")];
      await load(page, initial);
      await openHud(page, "#chenxi-beast");
      const screen = menu(page);
      await screen.getByRole("tab", { name: /靈獸之家/ }).click();
      await button(screen.locator('[data-beast-id="b6"]'), "加入隊伍").click();
      const choice = dialog(page, "選擇要替換的隊員");
      await expect(choice).toContainText("隊伍已滿");
      await fits(page, choice);
      await button(choice, "返回").click();
      expect((await saved(page)).chenxi.party).toHaveLength(5);
      expect((await saved(page)).chenxi.economy.beastHouse).toEqual([
        testBeast("boleng", 7, 4, "b6"),
      ]);
      await button(screen.locator('[data-beast-id="b6"]'), "加入隊伍").click();
      await choice.getByRole("button", { name: /垣芯 Lv5/ }).click();
      await expect(screen.locator("[aria-live]")).toHaveText(
        "波稜 已加入隊伍，垣芯 已移至靈獸之家",
      );
      await expect(screen.getByRole("tab", { name: /隊伍/ })).toHaveText(
        "隊伍（5/5）",
      );
      const state = (await saved(page)).chenxi;
      expect(state.party.map(({ id }) => id)).toEqual([
        "b1",
        "b2",
        "b3",
        "b4",
        "b6",
      ]);
      expect(state.economy.beastHouse).toEqual([
        testBeast("yuanxin", 5, 0, "b5"),
      ]);
      await button(screen, "關閉").click();
      await page.reload();
      await resume(page);
      const reloaded = (await saved(page)).chenxi;
      expect(reloaded.party.map(({ id }) => id)).toEqual([
        "b1",
        "b2",
        "b3",
        "b4",
        "b6",
      ]);
      expect(reloaded.economy.beastHouse.map(({ id }) => id)).toEqual(["b5"]);
    });

    test("隊伍切換、駐守徽章、個體裝備和長清單捲動", async ({ page }) => {
      const initial = cityParty([5, 5, 5, 5, 5]);
      initial.chenxi.party[1] = testBeast("shuoxin", 5, 0, "b2");
      initial.chenxi.beastSeq = 7;
      const { economy } = initial.chenxi;
      economy.beastHouse = [testBeast("xishu", 15, 0, "b6")];
      initial.chenxi.districts[1] = {
        owner: "player",
        level: 1,
        invested: 20000,
      };
      economy.lots[1] = {
        ...testBeast("mingzhu", 3, 0, "b7"),
        owner: "player",
        invested: 0,
      };
      economy.gear.beastOwned = { "claw-1": 2, "claw-2": 1 };
      economy.gear.beastEquipped = { b1: "claw-1", b3: "claw-2" };
      await load(page, initial);
      await openHud(page, "#chenxi-beast");
      const screen = menu(page);
      const card = (id: string) => screen.locator(`[data-beast-id="${id}"]`);
      const party = screen.getByRole("tab", { name: /隊伍/ });
      const house = screen.getByRole("tab", { name: /靈獸之家/ });
      await expect(party).toHaveText("隊伍（5/5）");
      await expect(house).toHaveText("靈獸之家（2）");
      await expect(screen.locator(".beast-badge-lead")).toHaveCount(1);
      await expect(card("b1")).toContainText("爪套 Lv1");
      await expect(card("b2")).toContainText("未裝備");
      await fits(page, screen);
      await screenshot(page, "menu-party");
      await button(card("b5"), "裝備").scrollIntoViewIfNeeded();
      await expect(button(card("b5"), "裝備")).toBeInViewport({ ratio: 1 });
      await screenshot(page, "menu-party-scrolled");
      await house.click();
      await expect(button(card("b6"), "加入隊伍")).toBeEnabled();
      await expect(card("b6")).toContainText("隊伍已滿，加入時可替換一名隊員");
      await expect(card("b7")).toContainText("駐守：晨光西町一");
      await expect(button(card("b7"), "加入隊伍")).toHaveCount(0);
      await fits(page, screen);
      await screenshot(page, "menu-house");
      await party.click();
      await button(card("b2"), "裝備").click();
      const choice = dialog(page, "爍芯 #2 的裝備");
      await expect(
        choice.getByRole("button", { name: /爪套 Lv2.*已由其他靈獸裝備/ }),
      ).toBeDisabled();
      await fits(page, choice);
      await screenshot(page, "equip-choice");
      await choice.getByRole("button", { name: /爪套 Lv1/ }).click();
      await expect(card("b2")).toContainText("爪套 Lv1");
      expect(
        (await saved(page)).chenxi.economy.gear.beastEquipped,
      ).toMatchObject({ b1: "claw-1", b2: "claw-1" });
      await button(card("b2"), "設為主力").click();
      await expect(screen.locator(".beast-card").first()).toHaveAttribute(
        "data-beast-id",
        "b2",
      );
      await expect(card("b2").locator(".beast-badge-lead")).toBeVisible();
      expect((await saved(page)).chenxi.beast?.id).toBe("b2");
      for (const id of ["b5", "b4", "b3", "b1"])
        await button(card(id), "移至靈獸之家").click();
      await expect(button(card("b2"), "移至靈獸之家")).toBeDisabled();
      await house.click();
      await button(card("b6"), "加入隊伍").click();
      await expect(party).toHaveText("隊伍（2/5）");
      await party.click();
      await button(card("b2"), "裝備").click();
      await button(choice, "卸下 爪套 Lv1").click();
      await expect
        .poll(async () => (await saved(page)).chenxi.economy.gear.beastEquipped)
        .not.toHaveProperty("b2");
      await button(screen, "關閉").click();
      await expect(roll(page)).toBeEnabled();
      expect((await saved(page)).turn).toBe(initial.turn);
      await openHud(page, "#chenxi-items");
      const bag = dialog(page, "背包");
      await expect(
        bag.getByRole("heading", { name: /爍芯 #1 Lv5・靈獸之家/ }),
      ).toBeAttached();
      await expect(
        bag.getByRole("heading", { name: /爍芯 #2 Lv5・隊伍/ }),
      ).toBeAttached();
    });

    test("勝利分享經驗，過起點用一段進化及一個成長提示", async ({ page }) => {
      const initial = cityParty([8, 9, 19]);
      initial.boardTile = 47;
      initial.previousTile = 46;
      initial.chenxi.beastSeq = 4;
      initial.chenxi.economy.beastHouse = [testBeast("boleng", 7, 4, "b4")];
      await load(page, initial);
      await roll(page).click();
      await expect(page.locator("#chenxi-beast")).toBeDisabled();
      const evolution = dialog(page, "靈獸進化");
      await expect(evolution).toHaveAttribute("data-mode", "fade");
      await button(evolution, "確定").click();
      const growth = dialog(page, "隊伍成長");
      await expect(page.locator("dialog[open]")).toHaveCount(1);
      await expect(growth).toContainText("爍芯 Lv8 → Lv9");
      await expect(growth).toContainText("進化：");
      await expect(growth.locator("li")).toHaveCount(2);
      await fits(page, growth);
      await screenshot(page, "growth-summary");
      await button(growth, "確定").click();
      await button(
        page.getByRole("dialog", { name: /升職|降職|職級維持|績優/ }),
        "確定",
      ).click();
      await button(page.locator(".board-dialog[open]"), "放棄").click();
      await expect(roll(page)).toBeEnabled();
      expect(
        (await saved(page)).chenxi.party.map(({ level }) => level),
      ).toEqual([9, 10, 20]);
      await fight(page, "nixin");
      await expect(result(page)).toContainText("靈獸經驗+13");
      await expect(result(page)).toContainText("隊員經驗各 +6");
      await screenshot(page, "battle-result");
      await button(result(page), "確定").click();
      await button(capture(page), "放過牠").click();
      await expect(roll(page)).toBeEnabled();
      const { party, economy } = (await saved(page)).chenxi;
      expect(party.map(({ xp }) => xp)).toEqual([13, 6, 6]);
      expect(economy.beastHouse).toEqual(initial.chenxi.economy.beastHouse);
    });

    test("黑幫手下與影的對決勝利不觸發收服", async ({ page }) => {
      await load(page, cityParty());
      await fight(page, null);
      await button(result(page), "確定").click();
      await expect(roll(page)).toBeEnabled();
      await expect(capture(page)).toHaveCount(0);
      await meetShadow(page);
      const scene = page.locator(".chenxi-script[open]");
      await button(scene, "跳過").click();
      await button(page, "自動戰鬥").click();
      await expect(result(page)).toContainText("勝利");
      await button(result(page), "確定").click();
      await button(scene, "跳過").click();
      while (await scene.count()) await button(scene, "跳過").click();
      await expect(roll(page)).toBeEnabled();
      await expect(capture(page)).toHaveCount(0);
    });

    test("舊存檔自動遷移並可用新主力挑戰魔王", async ({ page }) => {
      const initial = cityParty();
      const { party: _party, beastSeq: _seq, ...chenxi } = initial.chenxi;
      const { id: _id, ...legacyLead } = chenxi.beast!;
      chenxi.economy.gear.beastOwned = { "claw-1": 1 };
      chenxi.economy.gear.beastEquipped = { shuoxin: "claw-1" };
      const { id: _houseId, ...legacyReserve } = testBeast("qinglv", 5);
      await load(page, {
        ...initial,
        chenxi: {
          ...chenxi,
          beast: legacyLead,
          economy: { ...chenxi.economy, beastHouse: [legacyReserve] },
        },
      });
      await openHud(page, "#chenxi-beast");
      const screen = menu(page);
      await expect(
        screen.getByRole("tab", { name: "隊伍（1/5）" }),
      ).toBeVisible();
      await expect(screen.locator('[data-beast-id="b1"]')).toContainText(
        "爪套 Lv1",
      );
      await screen.getByRole("tab", { name: /靈獸之家/ }).click();
      await button(screen, "加入隊伍").click();
      await screen.getByRole("tab", { name: /隊伍/ }).click();
      await button(screen, "設為主力").click();
      await button(screen, "關閉").click();
      expect((await saved(page)).chenxi.beast).toMatchObject({
        id: "b2",
        species: "qinglv",
      });
      await openHud(page, '[data-chenxi-debug="boss-start"]');
      const intro = page.locator(
        '.chenxi-script[data-scene="boss-intro"][open]',
      );
      await button(intro, "跳過").click();
      await button(
        page.locator('.chenxi-script[data-scene="boss-opening"][open]'),
        "跳過",
      ).click();
      await expect(page.locator(".hunter-battle[open]")).toBeVisible();
      expect((await saved(page)).chenxi.boss.battle?.beast.species).toBe(
        "qinglv",
      );
    });
  });
}

test("正式遊戲不建立靈獸除錯掛鉤", async ({ page }) => {
  await load(page, cityParty(), false);
  expect(await page.evaluate(() => "__chenxiBeasts" in window)).toBe(false);
});
