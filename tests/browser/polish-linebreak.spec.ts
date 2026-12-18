import { expect, test } from "@playwright/test";
import { bossFixture, qualifiedBossFixture } from "../boss-fixtures";
import {
  bossDialog,
  jumpPolishTile,
  loadPolishSave,
  noHorizontalOverflow,
  polishCapture,
  polishViewports,
  scriptDialog,
  startPolishBoss,
  textLines,
} from "./polish-fixtures";

for (const viewport of polishViewports) {
  test.describe(`斷字 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    test("魔王戰手牌", async ({ page }) => {
      const save = bossFixture(14, "mingzhu");
      save.chenxi.hand = [
        "power",
        "berserk",
        "critical",
        "firstaid",
        "allheal",
        "seal",
        "escape",
        "swap",
      ];
      await loadPolishSave(page, save, { random: 0.5 });
      await expect(page.locator("#roll")).toBeEnabled();
      await page.evaluate(() =>
        (
          window as unknown as {
            __chenxiBoss: { setDealSeed(seed: number): void };
          }
        ).__chenxiBoss.setDealSeed(1813),
      );
      await startPolishBoss(page);
      const dialog = bossDialog(page);
      await polishCapture(page, "01-boss-hand");
      for (const [id, full, allowed] of [
        ["escape", "魔王戰不能逃跑", ["魔王戰", "不能逃跑"]],
        [
          "swap",
          "目前只有主力 1 隻，不能換手",
          ["目前只有主力 1 隻，", "不能換手"],
        ],
      ] as const) {
        const card = dialog.locator(`[data-card-id="${id}"]`);
        const lines = await textLines(card.locator(".hunter-restriction"));
        expect(lines).toEqual(lines.length === 1 ? [full] : allowed);
        await expect(card).toHaveAttribute("title", full);
        await expect(card).toHaveAttribute("aria-description", full);
      }
      await expect(dialog.locator("[data-hunter-card]")).toHaveCount(8);
      for (const button of await dialog
        .locator(".hunter-hand button, .hunter-actions button")
        .all())
        await expect(button).toBeInViewport({ ratio: 1 });
      await noHorizontalOverflow(dialog);
    });

    test("晨曦市結算與重玩確認", async ({ page }) => {
      const save = qualifiedBossFixture(30, "qinglv");
      save.chenxi.weaknesses = 3;
      await loadPolishSave(page, save, { random: 0.5 });
      await startPolishBoss(page);
      const dialog = bossDialog(page);
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now() + 2_000));
      const next = page.getByRole("button", { name: "跳過", exact: true });
      for (let round = 0; round < 15; round++) {
        if (await scriptDialog(page).count()) {
          await next.click();
        }
        await dialog.locator('[data-hunter-action="pass"]').click();
        const skill = dialog.locator('[data-hunter-action="skill"]');
        await (
          (await skill.isEnabled())
            ? skill
            : dialog.locator('[data-hunter-action="basic"]')
        ).click();
        await page.clock.runFor(1300);
        if (
          (await scriptDialog(page).count()) &&
          (await scriptDialog(page).getAttribute("data-scene")) ===
            "boss-victory"
        )
          break;
      }
      await expect(scriptDialog(page)).toHaveAttribute(
        "data-scene",
        "boss-victory",
      );
      for (const scene of ["victory", "legendary", "continuation"]) {
        if (
          scene === "continuation" &&
          ["boss-capture", "boss-miss"].includes(
            (await scriptDialog(page).getAttribute("data-scene")) ?? "",
          )
        )
          await next.click();
        await expect(scriptDialog(page)).toHaveAttribute(
          "data-scene",
          `boss-${scene}`,
        );
        await noHorizontalOverflow(scriptDialog(page));
        await next.click();
      }
      const result = page.getByRole("dialog", { name: "晨曦市結算" });
      await expect(result).toBeVisible();
      await polishCapture(page, "02-result");
      expect(
        (await textLines(result.locator("p").last())).some((line) =>
          line.includes("晨曦市"),
        ),
      ).toBe(true);
      await noHorizontalOverflow(result);
      await result.getByRole("button", { name: "回標題" }).click();
      await page
        .getByRole("button", { name: "重玩晨曦市", exact: true })
        .click();
      const replay = page.getByRole("dialog", { name: "重玩晨曦市" });
      await expect(replay).toBeVisible();
      await polishCapture(page, "03-replay");
      const lines = await textLines(replay.locator("p"));
      for (const word of ["晨曦市", "卡片"])
        expect(lines.join("\n").split(word).length).toBe(
          word === "晨曦市" ? 3 : 2,
        );
      await noHorizontalOverflow(replay);
    });

    test("影的邀請與相鄰台詞", async ({ page }) => {
      const save = bossFixture(30, "shuoxin");
      save.stats = { fitness: 950, morality: 10, intellect: 500, charm: 10 };
      save.chenxi.clues = 1;
      save.chenxi.story.gangChoice = null;
      await loadPolishSave(page, save);
      await expect(page.locator("#roll")).toBeEnabled();
      await page.evaluate(() => {
        void (
          window as unknown as { __chenxiMainline: { meet(): Promise<void> } }
        ).__chenxiMainline.meet();
      });
      const script = scriptDialog(page);
      const next = script.locator(".chenxi-script-next");
      await expect(script).toHaveAttribute("data-scene", "invite");
      for (let line = 0; line < 6; line++) {
        await noHorizontalOverflow(script);
        await next.click();
      }
      const copy = script.locator(".chenxi-script-text");
      await expect(copy).toHaveText("包括你父親。包括那些寄了十幾年的卡片。");
      await polishCapture(page, "04-invite");
      expect(
        (await textLines(copy)).some((line) => line.includes("卡片")),
      ).toBe(true);
      await noHorizontalOverflow(script);
      expect(
        await next.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
    });

    test("打卡衝刺說明", async ({ page }) => {
      await loadPolishSave(page, bossFixture());
      await jumpPolishTile(page, 13);
      const dialog = page.locator(".chenxi-commute");
      const copy = dialog.getByText(/點畫面左右半邊/);
      await expect(copy).toBeVisible();
      await polishCapture(page, "05-commute-help");
      expect(
        (await textLines(copy)).some((line) => line.includes("A／D")),
      ).toBe(true);
      await noHorizontalOverflow(dialog);
    });
  });
}
