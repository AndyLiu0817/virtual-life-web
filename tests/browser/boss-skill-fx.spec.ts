import { expect, test, type Page } from "@playwright/test";
import { bossFixture } from "../boss-fixtures";
import { BossBattle } from "../../src/game/boss-battle";
import { saveBossBattle } from "../../src/game/boss-flow";
import {
  bossDialog,
  loadPolishSave,
  polishCapture,
  polishViewports,
} from "./polish-fixtures";

async function openFight(
  page: Page,
  species: "shanleng" | "qinglv",
  enemy: "lieleng" | "zhangmu" | "body" = "lieleng",
  enemyActions = 0,
  motion = true,
) {
  const save = bossFixture(14, species);
  const battle = new BossBattle(save, () => 0.5, 712);
  if (enemy !== "lieleng") battle.state.hp.enemy.lieleng = 0;
  if (enemy === "body") {
    battle.state.hp.enemy.zhangmu = 0;
    battle.state.transformSeen = true;
  }
  battle.state.enemyActions = enemyActions;
  await loadPolishSave(page, saveBossBattle(save, battle), {
    random: 0.5,
    motion,
  });
  const dialog = bossDialog(page);
  await expect(dialog).toHaveAttribute("data-enemy", enemy);
  await page.evaluate(async () => {
    const module = "/src/battle-fx.ts";
    const { battleFx } = await import(module);
    await battleFx.preload();
    await Promise.all(
      [...document.querySelectorAll<HTMLImageElement>(".hunter-arena img")].map(
        (img) => img.decode().catch(() => undefined),
      ),
    );
  });
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 2_000));
  await dialog.locator('[data-hunter-action="pass"]').click();
  return dialog;
}

const palette = (page: Page) =>
  page.locator(".hunter-arena .battle-skill-plate");
const sprites = (page: Page) => page.locator(".hunter-arena .battle-fx-sprite");

async function seekSkill(page: Page, charge: number, strike = 0) {
  await page.locator(".hunter-arena").evaluate(
    (arena, times) => {
      for (const animation of arena.getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime =
          animation.id === "battle-fx-charge" ? times.charge : times.strike;
      }
    },
    { charge, strike },
  );
}

async function expectPlate(
  page: Page,
  name: string | RegExp,
  side: "ally" | "opponent",
) {
  const plate = palette(page);
  await expect(plate).toHaveText(name);
  await expect(plate).toHaveAttribute("data-skill", name);
  await expect(plate).toHaveAttribute("data-side", side);
  const layout = await plate.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const arena = el.closest(".hunter-arena")!.getBoundingClientRect();
    const dialog = el.closest("dialog")!;
    return {
      inside:
        box.left >= arena.left &&
        box.right <= arena.right &&
        box.top >= arena.top &&
        box.bottom <= arena.bottom,
      overlaps: [".hunter-header", ".hunter-controls", ".hunter-log"].filter(
        (selector) => {
          const other = dialog.querySelector(selector)!.getBoundingClientRect();
          return (
            other.height &&
            box.left < other.right &&
            box.right > other.left &&
            box.top < other.bottom &&
            box.bottom > other.top
          );
        },
      ),
    };
  });
  expect(layout).toEqual({ inside: true, overlaps: [] });
}

async function expectCleared(page: Page) {
  await expect(
    page.locator(
      ".hunter-arena .battle-fx, .hunter-arena .battle-skill-plate, .hunter-arena .battle-fx-sprite",
    ),
  ).toHaveCount(0);
}

for (const viewport of polishViewports) {
  test.describe(`魔王戰技能 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    test("環雷、依出招順序、倒數暫停和清理", async ({ page }) => {
      const dialog = await openFight(page, "shanleng");
      await dialog
        .getByRole("button", { name: "屬性技・環雷", exact: true })
        .click();
      await seekSkill(page, 225);
      await expectPlate(page, "環雷", "ally");
      await expect(dialog.locator("[data-ring]")).toHaveCount(2);
      await expect(dialog.locator("[data-lance]")).toHaveCount(0);
      await page.clock.runFor(350);
      await seekSkill(page, 350, 60);
      await expect(palette(page)).toHaveAttribute("data-phase", "strike");
      await expect(dialog.locator("[data-burst]")).toHaveCount(3);
      await polishCapture(page, "09-boss-ring");
      await expect(dialog.getByRole("timer")).toHaveText("36");
      await dialog
        .locator('[data-hunter-action="pass"]')
        .evaluate((button: HTMLButtonElement) => button.click());
      await page.clock.runFor(300);
      await seekSkill(page, 100);
      await expectPlate(page, "裂衝", "opponent");
      await expect(sprites(page)).toHaveCount(0);
      await expect(dialog.getByRole("timer")).toHaveText("36");
      await polishCapture(page, "10-boss-enemy");
      await page.clock.runFor(650);
      await expectCleared(page);
      await expect(dialog).toHaveAttribute("data-round", "2");
      await expect(dialog.locator(".hunter-controls")).toHaveAttribute(
        "aria-label",
        "主角出牌",
      );
    });

    test("稜衝蓄力與命中", async ({ page }) => {
      const dialog = await openFight(page, "shanleng");
      await dialog
        .getByRole("button", { name: "普通技・稜衝", exact: true })
        .click();
      await seekSkill(page, 282);
      await expectPlate(page, "稜衝", "ally");
      await expect(dialog.locator("[data-lance]")).toBeVisible();
      await expect(dialog.locator("[data-glint]")).toBeVisible();
      await polishCapture(page, "07-boss-prism-charge");
      await page.clock.runFor(345);
      await seekSkill(page, 345, 55);
      await expect(palette(page)).toHaveAttribute("data-phase", "strike");
      await expect(dialog.locator("[data-burst]").first()).toBeVisible();
      await polishCapture(page, "08-boss-prism-hit");
      await dialog.evaluate((el: HTMLDialogElement) => el.close());
      await expectCleared(page);
    });

    for (const [enemy, enemyActions, name] of [
      ["lieleng", 1, "稜裂"],
      ["zhangmu", 0, "幕撞"],
      ["zhangmu", 1, "立幕"],
      ["body", 0, "獸爪"],
      ["body", 2, "崩地"],
    ] as const) {
      test(`${name}與非閃稜系名牌`, async ({ page }) => {
        const dialog = await openFight(page, "qinglv", enemy, enemyActions);
        const basic = dialog.locator('[data-hunter-action="basic"]');
        const move = (await basic.textContent())!.split("・")[1];
        await basic.click();
        const firstSide = await palette(page).getAttribute("data-side");
        if (firstSide === "ally") {
          await expectPlate(page, move, "ally");
          await expect(sprites(page)).toHaveCount(0);
          await page.clock.runFor(650);
        }
        await seekSkill(page, 100);
        await expectPlate(page, name, "opponent");
        await expect(sprites(page)).toHaveCount(0);
        if (name === "崩地") await polishCapture(page, "11-boss-body");
        await page.clock.runFor(650);
        if (firstSide === "opponent") {
          await expectPlate(page, move, "ally");
          await expect(sprites(page)).toHaveCount(0);
          await page.clock.runFor(650);
        }
        await expectCleared(page);
      });
    }

    test("減少動態使用環雷簡化版本", async ({ page }) => {
      const dialog = await openFight(page, "shanleng", "lieleng", 0, false);
      await dialog
        .getByRole("button", { name: "屬性技・環雷", exact: true })
        .click();
      await page.clock.runFor(350);
      await expect(palette(page)).toHaveAttribute("data-reduced", "true");
      await expect(dialog.locator("[data-ring]")).toHaveCount(2);
      await expect(dialog.locator(".battle-fx-tint")).toHaveCount(0);
      await expect(dialog.locator("[data-burst]")).toHaveCount(1);
      await page.clock.runFor(950);
      await expectCleared(page);
    });
  });
}
