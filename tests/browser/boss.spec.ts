import { expect, test, type Page } from "@playwright/test";
import { qualifiedBossFixture, bossFixture } from "../boss-fixtures";
import type { Save } from "../../src/game/saves";
import { withBoss, withOutcome } from "../../src/game/boss-flow";

test.describe.configure({ mode: "parallel" });

const key = "virtual-life-web:v3:slot:0";
const settings = "virtual-life-web.battle";
const battle = (page: Page) => page.locator(".hunter-battle[open]");
const script = (page: Page, id: string) =>
  page.locator(`.chenxi-script[data-scene="boss-${id}"][open]`);
const choice = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

const saved = (page: Page): Promise<Save> =>
  page.evaluate((slot) => JSON.parse(localStorage.getItem(slot)!), key);

async function openSlot(page: Page) {
  await choice(page, "繼續遊戲").click();
  await page.locator("#use-0").click();
}

async function load(page: Page, save: Save, reduced = true, timer = true) {
  await page.emulateMedia({
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  await page.addInitScript(
    ({ key, save, settings, timer }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(save));
      if (!localStorage.getItem(settings))
        localStorage.setItem(settings, JSON.stringify({ timer }));
      Math.random = () => 0.5;
    },
    { key, save, settings, timer },
  );
  await page.goto("/?debug=chenxi", { waitUntil: "domcontentloaded" });
  await openSlot(page);
}

async function debugButton(page: Page, id: string) {
  await page.locator("[aria-controls=hud-menu]:visible").first().click();
  await page.locator(`[data-chenxi-debug="${id}"]`).click();
}

async function skip(page: Page, id: string) {
  await script(page, id)
    .getByRole("button", { name: "跳過", exact: true })
    .click();
}

async function startBattle(
  page: Page,
  gang: "refuse" | "join",
  startedFromReady = false,
) {
  if (!startedFromReady) await debugButton(page, "boss-start");
  const scene = script(page, "intro");
  const next = scene.locator(".chenxi-script-next");
  await expect(scene).toContainText("風先停了");
  for (let step = 0; step < 3; step++) await next.click();
  await expect(scene).toContainText(
    gang === "join" ? "我說過，棋盤上還是對手。" : "之前沒說完的那句，現在說。",
  );
}

async function assertLayout(page: Page, surface: ReturnType<Page["locator"]>) {
  await expect(surface).toBeVisible();
  const visible = await surface.evaluate((element) => {
    const buttons = [...element.querySelectorAll("button")];
    return {
      fits: element.scrollWidth <= element.clientWidth + 1,
      buttons: buttons.every((button) => {
        const box = button.getBoundingClientRect();
        return (
          box.width >= 44 &&
          box.height >= 44 &&
          box.left >= 0 &&
          box.top >= 0 &&
          box.right <= innerWidth + 1 &&
          box.bottom <= innerHeight + 1
        );
      }),
    };
  });
  expect(visible).toEqual({ fits: true, buttons: true });
}

async function screenshot(page: Page, orientation: string, name: string) {
  if (!process.env.BOSS_SCREENSHOTS) return;
  await page.screenshot({
    path: `${process.env.BOSS_SCREENSHOTS}/${orientation}-${name}.jpg`,
    type: "jpeg",
    quality: 78,
    animations: "disabled",
  });
}

async function waitForBattlePlayback(page: Page) {
  await expect
    .poll(async () => {
      if (await page.locator("dialog.chenxi-script[open]").count())
        return "story";
      const open = battle(page);
      if (!(await open.count())) return "closed";
      return (await open.getAttribute("data-playing")) === null
        ? "ready"
        : "playing";
    })
    .not.toBe("playing");
}

async function attack(page: Page, useCards = false) {
  await waitForBattlePlayback(page);
  if (await page.locator("dialog.chenxi-script[open]").count()) return;
  const controls = battle(page);
  if (useCards) {
    const cards = controls.locator("[data-hunter-card]");
    const elements = await cards.evaluateAll((buttons) =>
      buttons.map((button) => ({
        id: (button as HTMLButtonElement).dataset.cardId!,
        type: (button as HTMLElement).dataset.element!,
      })),
    );
    const wild = elements.findIndex(({ id }) => id === "charge");
    const group = ["木", "火", "水", "土"]
      .map((type) =>
        elements.flatMap((card, index) =>
          card.type === type && card.id !== "swap" && card.id !== "escape"
            ? [index]
            : [],
        ),
      )
      .sort((a, b) => b.length - a.length)[0];
    if (group.length >= 2 || (group.length === 1 && wild >= 0)) {
      for (const index of [...group, ...(wild >= 0 ? [wild] : [])].slice(0, 3))
        await cards.nth(index).click();
      await controls.locator('[data-hunter-action="play"]').click();
    } else await controls.locator('[data-hunter-action="pass"]').click();
  } else await controls.locator('[data-hunter-action="pass"]').click();
  await waitForBattlePlayback(page);
  if (await page.locator("dialog.chenxi-script[open]").count()) return;
  const basic = controls.locator('[data-hunter-action="basic"]');
  if (await basic.count()) {
    const skill = controls.locator('[data-hunter-action="skill"]');
    if (await skill.isEnabled()) await skill.click();
    else await basic.click();
    await waitForBattlePlayback(page);
  }
}

for (const [orientation, viewport] of Object.entries({
  portrait: { width: 390, height: 844 },
  landscape: { width: 1280, height: 720 },
})) {
  test.describe(`追獵者 ${orientation}`, () => {
    test.use({ viewport });
    test.describe.configure({ timeout: 60_000 });

    test("條件提示、重載重播登場、兩階段戰勝、曦樞締約、S 與重玩", async ({
      page,
    }) => {
      const initial = qualifiedBossFixture(30, "qinglv");
      initial.chenxi.jobLevel = 3;
      initial.chenxi.battles.wins = 16;
      initial.cash = 370000;
      initial.chenxi.weaknesses = 3;
      initial.chenxi.economy.beastHouse = [
        { id: "b2", species: "shuoxin", level: 10, xp: 0 },
        { id: "b3", species: "yuanxin", level: 10, xp: 0 },
      ];
      await load(page, initial);
      await expect(page.locator("#roll")).toBeEnabled();
      await debugButton(page, "boss-ready");
      await expect(page.locator(".board-dialog[open]")).toContainText(
        "過關條件已達成",
      );
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          turn: initial.turn,
          chenxi: { boss: { phase: "ready", introSeen: false } },
        });
      await choice(page, "確定").click();
      await expect(script(page, "intro")).toBeVisible();
      await page.reload({ waitUntil: "domcontentloaded" });
      await openSlot(page);
      await startBattle(page, "refuse", true);
      await screenshot(page, orientation, "01-intro-refused");
      await skip(page, "intro");
      await skip(page, "opening");
      await expect(battle(page)).toHaveAttribute("data-enemy", "lieleng");
      await expect(battle(page).getByRole("progressbar")).toHaveCount(2);
      await expect(
        battle(page).getByRole("button", { name: "換手", exact: true }),
      ).toHaveCount(0);
      await assertLayout(page, battle(page));
      await screenshot(page, orientation, "03-phase-one-lieleng");
      await screenshot(page, orientation, "09-three-weaknesses");
      let previous = "";
      for (let round = 0; round < 15; round++) {
        if (await script(page, "transform").count()) {
          await expect(
            battle(page).locator(".hunter-enemy-hp progress"),
          ).toHaveJSProperty("position", 0.5);
          await screenshot(page, orientation, "06-transform");
          await skip(page, "transform");
          await screenshot(page, orientation, "07-half-health-after");
        }
        if ((await saved(page)).chenxi.boss.phase === "cleared") break;
        const current = await battle(page).getAttribute("data-enemy");
        if (previous !== current && current === "zhangmu")
          await screenshot(page, orientation, "04-phase-one-zhangmu");
        if (previous !== current && current === "body") {
          await assertLayout(page, battle(page));
          await screenshot(page, orientation, "08-phase-two");
        }
        if (current === "zhangmu")
          await screenshot(page, orientation, "05-half-health-before");
        previous = current ?? "";
        await attack(page);
      }
      await expect(script(page, "victory")).toBeVisible();
      await screenshot(page, orientation, "14-victory");
      await skip(page, "victory");
      await expect(script(page, "legendary")).toBeVisible();
      await screenshot(page, orientation, "15-legendary");
      await page.evaluate(() =>
        (
          window as unknown as {
            __chenxiBoss: { setRandom(sequence: number[]): void };
          }
        ).__chenxiBoss.setRandom([0]),
      );
      await skip(page, "legendary");
      await expect(script(page, "capture")).toBeVisible();
      await screenshot(page, orientation, "16-capture");
      await skip(page, "capture");
      await expect(script(page, "continuation")).toContainText("祁默");
      await expect(script(page, "continuation")).toContainText("待續");
      await screenshot(page, orientation, "18-continuation");
      await skip(page, "continuation");
      const result = page.getByRole("dialog", { name: "晨曦市結算" });
      await expect(result.getByRole("row")).toHaveCount(6);
      await expect(result.locator("[data-grade]")).toHaveAttribute(
        "data-grade",
        "S",
      );
      await assertLayout(page, result);
      await screenshot(page, orientation, "19-grade-s");
      await choice(page, "回標題").click();
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          chenxi: {
            boss: { phase: "cleared" },
            result: { outcome: "cleared" },
            party: expect.arrayContaining([
              { id: "b4", species: "xishu", level: 15, xp: 0 },
            ]),
          },
          campaign: {
            legendary: "captured",
            ratings: { chenxi: { grade: "S", points: 3 } },
          },
        });
      await expect(choice(page, "重玩晨曦市")).toBeVisible();
      await screenshot(page, orientation, "21-title");
      await choice(page, "重玩晨曦市").click();
      const replay = page.getByRole("dialog", { name: "重玩晨曦市" });
      await expect(replay).toContainText("評價會保留較高的那次");
      await assertLayout(page, replay);
      await screenshot(page, orientation, "22-replay-confirmation");
      await choice(page, "取消").click();
      await expect(choice(page, "重玩晨曦市")).toBeVisible();
      await choice(page, "重玩晨曦市").click();
      await expect(choice(page, "確認")).toBeFocused();
      await page.keyboard.press("Enter");
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          turn: 0,
          stats: initial.chenxiStart!.stats,
          cash: initial.chenxiStart!.cash,
          cards: initial.chenxiStart!.cards,
          chenxi: { boss: { phase: "locked" }, result: { outcome: null } },
          campaign: {
            legendary: "captured",
            ratings: { chenxi: { grade: "S" } },
          },
        });
      await expect(page.locator("#roll")).toBeEnabled();
    });

    test("入幫分支、八張牌、連鎖／必殺、時限自動出牌與續戰", async ({
      page,
    }) => {
      const initial = bossFixture(14, "mingzhu");
      initial.chenxi.story.gangChoice = "join";
      initial.chenxi.hand = [
        "power",
        "berserk",
        "critical",
        "firstaid",
        "allheal",
        "seal",
        "escape",
        "swap",
      ];
      await page.clock.install();
      await load(page, initial, false);
      await expect(page.locator("#roll")).toBeEnabled();
      await page.evaluate(() =>
        (
          window as unknown as {
            __chenxiBoss: { setDealSeed(seed: number): void };
          }
        ).__chenxiBoss.setDealSeed(1088),
      );
      await startBattle(page, "join");
      await screenshot(page, orientation, "02-intro-accepted");
      await skip(page, "intro");
      await skip(page, "opening");
      const arena = battle(page);
      await expect(arena.locator("[data-hunter-card]")).toHaveCount(8);
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      await expect(arena.locator("[data-battle-action='special']")).toHaveCount(
        0,
      );
      await expect(arena.locator('[data-card-id="escape"]')).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      await expect(arena.locator('[data-card-id="swap"]')).toContainText(
        "目前只有主力 1 隻，不能換手",
      );
      await screenshot(page, orientation, "10-hand");
      await screenshot(page, orientation, "11-zero-weaknesses");
      const power = arena.locator('[data-card-id="power"]');
      await power.focus();
      await page.keyboard.press("Space");
      await expect(power).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Tab");
      await arena.locator('[data-card-id="berserk"]').click();
      await expect(arena.getByRole("status")).toContainText("靈能連鎖・火");
      await screenshot(page, orientation, "12-chain");
      await arena.locator('[data-card-id="critical"]').click();
      await expect(arena.locator('[data-hunter-action="play"]')).toHaveText(
        /必殺・/,
      );
      await screenshot(page, orientation, "13-special");
      if (process.env.BOSS_SCREENSHOTS) {
        await page.clock.runFor(31_000);
        await expect(arena.getByRole("timer")).toHaveText(/^0[1-5]$/);
        await screenshot(page, orientation, "13b-timer-urgent");
      }
      await page.clock.fastForward(36_000);
      const center = arena.locator(".battle-center-special");
      await expect(center).toHaveAttribute("data-job", initial.chenxi.job);
      await expect(center.locator("strong")).toHaveText(/必殺・/);
      if (orientation === "portrait") {
        await arena.locator('[data-playback="skip"]').click();
      } else {
        await page.clock.runFor(1000);
        await expect(arena.locator(".hunter-special-hit")).toHaveText(/^−\d+$/);
        await page.clock.runFor(4000);
      }
      await expect(center).toHaveCount(0);
      await expect(arena.locator('[data-playback="speed"]')).toBeEnabled();
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          chenxi: {
            hand: expect.not.arrayContaining(["power", "berserk", "critical"]),
            boss: { battle: { round: 2 } },
          },
        });
      const snapshot = (await saved(page)).chenxi.boss.battle;
      const hand = await arena
        .locator("[data-hunter-card]")
        .evaluateAll((nodes) =>
          nodes.map((element) => (element as HTMLElement).dataset.cardId),
        );
      await page.reload({ waitUntil: "domcontentloaded" });
      await openSlot(page);
      await expect(script(page, "intro")).toHaveCount(0);
      await expect(arena).toHaveAttribute("data-round", "2");
      await expect
        .poll(async () => (await saved(page)).chenxi.boss.battle)
        .toEqual(snapshot);
      await expect
        .poll(() =>
          arena
            .locator("[data-hunter-card]")
            .evaluateAll((nodes) =>
              nodes.map((element) => (element as HTMLElement).dataset.cardId),
            ),
        )
        .toEqual(hand);
      await page.clock.fastForward(36_000);
      await expect
        .poll(async () => (await saved(page)).chenxi.hand)
        .toEqual(["firstaid", "allheal", "seal", "escape", "swap"]);
      await expect
        .poll(async () => (await saved(page)).chenxi.boss.battle?.round)
        .toBe(3);
    });

    test("關閉限時、缺檔替代、敗北扣錢與第五回合開打", async ({ page }) => {
      const initial = bossFixture(1, "zhiyuan");
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.route(/arena_city_.*\.png$/, (route) =>
        route.fulfill({ status: 404 }),
      );
      await load(page, initial, false, false);
      await expect(page.locator("#roll")).toBeEnabled();
      await debugButton(page, "boss-start");
      await skip(page, "intro");
      await skip(page, "opening");
      await expect(battle(page).getByRole("timer")).toHaveCount(0);
      for (
        let round = 0;
        round < 5 && !(await script(page, "defeat").count());
        round++
      )
        await attack(page);
      await expect(script(page, "defeat")).toBeVisible();
      await screenshot(page, orientation, "23-defeat");
      await skip(page, "defeat");
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          cash: 900,
          chenxi: {
            boss: {
              phase: "retreated",
              nextTurn: initial.turn + 5,
              attempts: 1,
              battle: null,
            },
          },
        });
      await page.unroute(/arena_city_.*\.png$/);
      for (const delay of [4, 5]) {
        await page.evaluate(
          ({ key, turn }) => {
            const save = JSON.parse(localStorage.getItem(key)!);
            save.turn = turn;
            localStorage.setItem(key, JSON.stringify(save));
          },
          { key, turn: initial.turn + delay },
        );
        await page.reload({ waitUntil: "domcontentloaded" });
        await openSlot(page);
        if (delay === 4) {
          await expect(page.locator("#roll")).toBeEnabled();
          await expect(script(page, "rematch")).toHaveCount(0);
        } else await expect(script(page, "rematch")).toBeVisible();
      }
      await skip(page, "rematch");
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          chenxi: { boss: { attempts: 2, battle: { round: 1 } } },
        });
      for (
        let round = 0;
        round < 5 && !(await script(page, "defeat").count());
        round++
      )
        await attack(page);
      const defeat = script(page, "defeat");
      for (let line = 0; line < 3; line++)
        await defeat.locator(".chenxi-script-next").click();
      await expect(defeat).toContainText("再給你一次。別以為還有很多次");
      expect(errors).toEqual([]);
    });

    test("第 60 回仍可開戰，收服失敗、C 評價與入幫伏筆", async ({ page }) => {
      const initial = withBoss(bossFixture(30, "qinglv"), { phase: "ready" });
      initial.turn = 59;
      initial.chenxi.story.gangChoice = "join";
      initial.chenxi.weaknesses = 1;
      initial.chenxi.hand = [
        "initiative",
        "combo",
        "charge",
        "firstaid",
        "allheal",
        "drain",
        "power",
        "berserk",
        "critical",
      ];
      await load(page, initial);
      await expect(script(page, "intro")).toBeVisible();
      await skip(page, "intro");
      await skip(page, "opening");
      await expect(battle(page).locator(".hunter-weaknesses")).toContainText(
        "弱點（1／3）",
      );
      await expect(battle(page).locator('[data-revealed="false"]')).toHaveCount(
        2,
      );
      for (let round = 0; round < 15; round++) {
        await waitForBattlePlayback(page);
        if (await script(page, "transform").count())
          await skip(page, "transform");
        if ((await saved(page)).chenxi.boss.phase === "cleared") break;
        await attack(page, true);
      }
      await skip(page, "victory");
      await skip(page, "legendary");
      await expect(script(page, "miss")).toBeVisible();
      await screenshot(page, orientation, "17-capture-missed");
      await skip(page, "miss");
      await skip(page, "continuation");
      const result = page.getByRole("dialog", { name: "晨曦市結算" });
      await expect(result.locator("[data-grade]")).toHaveAttribute(
        "data-grade",
        "C",
      );
      await screenshot(page, orientation, "20-grade-c");
      await choice(page, "回標題").click();
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          chenxi: {
            boss: { phase: "cleared" },
            result: { outcome: "cleared" },
          },
          campaign: {
            legendary: "missed",
            flags: { darkSeed: true },
            ratings: { chenxi: { grade: "C" } },
          },
        });
    });

    for (const ordinary of [true, false]) {
      test(
        ordinary
          ? "失敗後接受平凡人生並可重載"
          : "失敗後還原晨曦市起點並保留評價",
        async ({ page }) => {
          const initial = bossFixture();
          initial.turn = 59;
          initial.campaign.flags.redemptionSeed = true;
          initial.cash = 80_000;
          await load(page, initial);
          await debugButton(page, "0");
          await expect(script(page, "failure")).toContainText(
            "第 60 個回合就這樣過完了",
          );
          if (ordinary) await screenshot(page, orientation, "24-failure");
          await skip(page, "failure");
          const dialog = page.locator(".board-dialog[open]");
          await assertLayout(page, dialog);
          if (ordinary)
            await screenshot(page, orientation, "25-failure-choice");
          await choice(
            page,
            ordinary ? "接受平凡人生" : "從這張地圖開頭重來",
          ).click();
          if (ordinary) {
            await expect(script(page, "ordinary")).toContainText("平凡人生");
            await skip(page, "ordinary");
            await expect
              .poll(() => saved(page))
              .toMatchObject({
                turn: 60,
                chenxi: {
                  boss: { phase: "failed" },
                  result: { outcome: "ordinary" },
                },
              });
            const result = page.getByRole("dialog", { name: "平凡人生" });
            await assertLayout(page, result);
            await screenshot(page, orientation, "26-ordinary-ending");
            await page.reload({ waitUntil: "domcontentloaded" });
            await openSlot(page);
            await expect(result).toBeVisible();
            await expect(script(page, "failure")).toHaveCount(0);
          } else {
            await skip(page, "restart");
            await expect
              .poll(() => saved(page))
              .toMatchObject({
                turn: 0,
                stats: initial.chenxiStart!.stats,
                cash: initial.chenxiStart!.cash,
                chenxi: {
                  boss: { phase: "locked" },
                  result: { outcome: null },
                },
                campaign: { flags: { redemptionSeed: true } },
              });
            await expect(page.locator("#roll")).toBeEnabled();
          }
        },
      );
    }
  });
}

test("讀取手動存檔仍更新自動存檔，重玩才更新選定的存檔格", async ({ page }) => {
  const save = bossFixture();
  const cleared = withOutcome(withBoss(save, { phase: "cleared" }), "cleared");
  const ordinary = withOutcome(withBoss(save, { phase: "failed" }), "ordinary");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(
    ({ save, cleared, ordinary }) => {
      localStorage.setItem("virtual-life-web:v3:slot:1", JSON.stringify(save));
      localStorage.setItem(
        "virtual-life-web:v3:slot:2",
        JSON.stringify(cleared),
      );
      localStorage.setItem(
        "virtual-life-web:v3:slot:3",
        JSON.stringify(ordinary),
      );
    },
    { save, cleared, ordinary },
  );
  await page.goto("/?debug=chenxi", { waitUntil: "domcontentloaded" });
  await choice(page, "繼續遊戲").click();
  await page.locator("#use-1").click();
  await expect(page.locator("#roll")).toBeEnabled();
  await debugButton(page, "boss-weak3");
  const slot = (index: number): Promise<Save> =>
    page.evaluate(
      (index) =>
        JSON.parse(localStorage.getItem(`virtual-life-web:v3:slot:${index}`)!),
      index,
    );
  await expect.poll(() => slot(0)).toMatchObject({ chenxi: { weaknesses: 3 } });
  await expect.poll(() => slot(1)).toMatchObject({ chenxi: { weaknesses: 0 } });
  await page.locator("[aria-controls=hud-menu]:visible").first().click();
  await page.locator("#home").click();
  await choice(page, "重玩晨曦市").click();
  await expect(choice(page, "重玩")).toHaveCount(2);
  await expect(page.locator("#use-1")).toHaveCount(0);
  await page.locator("#use-2").click();
  await choice(page, "確認").click();
  await expect
    .poll(() => slot(2))
    .toMatchObject({
      turn: 0,
      chenxi: { result: { outcome: null }, boss: { phase: "locked" } },
    });
  await expect
    .poll(() => slot(3))
    .toMatchObject({
      turn: save.turn,
      chenxi: { result: { outcome: "ordinary" } },
    });
});
