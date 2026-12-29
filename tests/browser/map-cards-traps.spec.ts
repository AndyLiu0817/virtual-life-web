import { expect, test, type Locator, type Page } from "@playwright/test";
import { mapCardTuning } from "../../src/data/map-card-tuning";
import { createSave, type Save } from "../../src/game/saves";
import { bossFixture } from "../boss-fixtures";
import {
  confirmStarterCards,
  starterCards,
  jumpPolishTile,
  loadPolishSave,
  polishCapture,
  dismissQuestBoard,
} from "./polish-fixtures";

const boardDialog = (page: Page) => page.locator(".board-dialog[open]");
const use = (page: Page, label: string) =>
  boardDialog(page).getByRole("button", { name: label, exact: true });
const roll = (page: Page) => page.locator("#roll");
const notice = (page: Page) => page.locator("#notice");
const pawn = (page: Page, side: "player" | "shadow") =>
  page.locator(side === "player" ? ".board-pawn" : ".board-rival");
const status = (host: Page | Locator, name: string) =>
  host.locator(`[data-map-status="${name}"]`);
const tile = (page: Page, id: number) =>
  page.locator(`.board-tile[data-tile="${id}"]`);
const banner = (page: Page) => page.locator(".map-card-banner");
const standing = (page: Page, side: "player" | "shadow") =>
  pawn(page, side).locator('image[data-pose="stand"]');
const rivalShieldEdge = (page: Page) =>
  page.locator("[data-rival-shield-edge]");
async function closeDraw(page: Page) {
  await page
    .getByRole("dialog", { name: /抽到(戰鬥|地圖)卡/ })
    .getByRole("button", { name: "確定", exact: true })
    .click();
}
const read = (page: Page): Promise<Save> =>
  page.evaluate(() =>
    JSON.parse(localStorage.getItem("virtual-life-web:v3:slot:0")!),
  );

const property = (owner: string) => ({
  owner,
  level: 2 as const,
  invested: 24000,
});
const lot = (owner: string) => ({
  id: "b20",
  species: "qinglv",
  level: 4,
  xp: 0,
  owner,
  invested: 0,
});
function city(hand: string[], shadowHand: string[] = []) {
  const save = bossFixture();
  save.cash = 100000;
  save.boardTile = 21;
  save.chenxi.mapHand = hand;
  save.chenxi.shadow = {
    ...save.chenxi.shadow,
    active: true,
    tile: 25,
    cash: 40000,
    mapHand: shadowHand,
  };
  return save;
}
const hand = (page: Page) => page.getByRole("dialog", { name: "地圖卡手牌" });
async function openHand(page: Page, category = "陷害") {
  const button = page.locator("#map-hand");
  if (page.viewportSize()!.width === 390) {
    await page.locator(".hud-menu-trigger").click();
    await expect(page.locator("#hud-menu #map-hand")).toBeVisible();
  } else {
    await expect(page.locator(".hud-menu-buttons #map-hand")).toBeVisible();
    expect((await button.boundingBox())!.x).toBeLessThan(
      (await page.locator(".hud-menu-trigger").boundingBox())!.x,
    );
  }
  await button.click();
  await hand(page).getByRole("button", { name: category, exact: true }).click();
}

async function selectTrap(page: Page, name: string) {
  await openHand(page);
  await hand(page)
    .getByRole("button", { name: new RegExp(name) })
    .click();
  const use = hand(page).getByRole("button", { name: "使用", exact: true });
  await expect(use).toBeEnabled();
  const art = hand(page).locator(".map-hand-card[aria-pressed=true] img");
  await expect
    .poll(() => art.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  expect(
    await art.evaluate(
      (image) => getComputedStyle(image.closest(".map-card")!).filter,
    ),
  ).toBe("none");
  await use.click();
}
const confirm = (page: Page) =>
  hand(page).getByRole("button", { name: "確定使用" }).click();

async function playShield(page: Page) {
  await openHand(page, "防禦");
  await hand(page)
    .getByRole("button", { name: /防護罩/ })
    .click();
  await hand(page).getByRole("button", { name: "使用", exact: true }).click();
  await confirm(page);
  // dialog 的 close 事件是非同步的，要等防護罩真的寫入並顯示後才能繼續。
  await expect(hand(page)).toHaveCount(0);
  await expect(status(pawn(page, "player"), "shield")).toHaveCount(1);
  await expect(roll(page)).toBeEnabled();
}

async function bounds(dialog: Locator) {
  const box = (await dialog.boundingBox())!;
  const { width, height } = dialog.page().viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(height + 1);
}
async function reopen(page: Page) {
  await expect(roll(page)).toBeEnabled();
  await page.reload();
  await expect(page.locator("#continue")).toBeEnabled();
  await page.locator("#continue").click();
  await page.locator("#use-0").click();
}
async function shadowTurn(page: Page, dice: number[] = [1, 1]) {
  await expect(roll(page)).toBeEnabled();
  await page.evaluate((dice) => {
    void (
      window as unknown as {
        __chenxiMainline: { shadowTurn: (dice: number[]) => Promise<void> };
      }
    ).__chenxiMainline.shadowTurn(dice);
  }, dice);
}
async function advance(page: Page, ms = mapCardTuning.bannerMs) {
  await page.clock.fastForward(ms + 20);
}
async function svgImage(image: Locator) {
  await expect
    .poll(() =>
      image.evaluate(
        (node) =>
          new Promise<number>((resolve) => {
            const probe = new Image();
            probe.onload = () => resolve(probe.naturalWidth);
            probe.onerror = () => resolve(0);
            probe.src = node.getAttribute("href")!;
          }),
      ),
    )
    .toBeGreaterThan(0);
}

async function shieldPixelDifference(
  page: Page,
  before: Buffer,
  after: Buffer,
) {
  return page.evaluate(
    async ({ before, after }) => {
      async function pixels(base64: string) {
        const image = new Image();
        image.src = `data:image/png;base64,${base64}`;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 140;
        const context = canvas.getContext("2d")!;
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, 140, 140).data;
      }
      const [a, b] = await Promise.all([pixels(before), pixels(after)]);
      const annulus = { sum: 0, count: 0 };
      const center = { sum: 0, count: 0 };
      for (let y = 0; y < 140; y++) {
        for (let x = 0; x < 140; x++) {
          const radius = Math.hypot(x + 0.5 - 70, y + 0.5 - 70);
          const region =
            radius <= 14
              ? center
              : radius >= 30 && radius <= 50
                ? annulus
                : null;
          if (!region) continue;
          const i = (y * 140 + x) * 4;
          region.sum +=
            (Math.abs(a[i] - b[i]) +
              Math.abs(a[i + 1] - b[i + 1]) +
              Math.abs(a[i + 2] - b[i + 2])) /
            3;
          region.count++;
        }
      }
      return {
        annulus: annulus.sum / annulus.count,
        center: center.sum / center.count,
      };
    },
    { before: before.toString("base64"), after: after.toString("base64") },
  );
}

async function placeSavedRival(
  page: Page,
  state: Partial<Save["chenxi"]["shadow"]>,
) {
  await page.evaluate((state) => {
    const key = "virtual-life-web:v3:slot:0";
    const save = JSON.parse(localStorage.getItem(key)!) as Save;
    Object.assign(save.chenxi.shadow, state);
    localStorage.setItem(key, JSON.stringify(save));
  }, state);
  await reopen(page);
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test.describe(`PR-B ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    test("首次進城顯示兩張卡，鎖住骰子，讀檔後不再出現", async ({ page }) => {
      await loadPolishSave(page, {
        ...createSave({
          name: "晨曦旅人",
          gender: "girl",
          birthday: { month: 5, day: 13 },
          bloodType: "A",
        }),
        stage: "earlyExit",
        education: "high",
        ending: "universityExamFail",
      });
      await page.getByRole("button", { name: "前往晨曦市" }).click();
      const reward = starterCards(page);
      await expect(reward).toBeVisible();
      await expect(roll(page)).toBeDisabled();
      await expect(status(page, "shield")).toHaveCount(0);
      await expect(reward.locator("li")).toHaveCount(2);
      await bounds(reward);
      const dialog = (await reward.boundingBox())!;
      const confirmBox = (await reward
        .getByRole("button", { name: "確認" })
        .boundingBox())!;
      expect(
        dialog.y + dialog.height - confirmBox.y - confirmBox.height,
      ).toBeLessThan(32);
      expect(dialog.x + dialog.width / 2).toBeCloseTo(viewport.width / 2, 0);
      expect(dialog.y + dialog.height / 2).toBeCloseTo(viewport.height / 2, 0);
      for (const [id, name] of [
        ["swiftshoes", "順風鞋"],
        ["shield", "防護罩"],
      ]) {
        const card = reward.locator(`[data-map-card-id="${id}"]`);
        await expect(card.getByRole("heading")).toHaveText(name);
        await expect(card.locator("p")).not.toBeEmpty();
        const image = card.locator("img");
        await expect
          .poll(() =>
            image.evaluate((img: HTMLImageElement) => img.naturalWidth),
          )
          .toBeGreaterThan(0);
        await expect(image).toHaveCSS("object-fit", "contain");
        await expect(image).toBeInViewport({ ratio: 1 });
      }
      await page.keyboard.press("Escape");
      await expect(reward).toBeVisible();
      await confirmStarterCards(page);
      await expect(reward).toHaveCount(0);
      await use(page, "確定").click();
      await reopen(page);
      await expect(roll(page)).toBeEnabled();
      await expect(reward).toHaveCount(0);
      await expect(status(page, "shield")).toHaveCount(0);
      expect((await read(page)).chenxi.mapHand).toEqual([
        "swiftshoes",
        "shield",
      ]);
    });

    test("打出防護罩會包住棋子，讀檔保留，擋一次後消失", async ({ page }) => {
      const save = city(["shield", "shield"], ["audit"]);
      await loadPolishSave(page, save, { motion: true });
      const player = pawn(page, "player");
      const bubble = status(player, "shield");
      await expect(roll(page)).toBeEnabled();
      await expect(bubble).toHaveCount(0);
      await playShield(page);
      await expect(bubble).toHaveCount(1);
      await expect(bubble.locator("ellipse")).toHaveCount(0);
      await expect(
        bubble.locator('circle[data-layer="shield_glass"]'),
      ).toHaveCount(1);
      const stars = bubble.locator('[data-layer="sparkle_white"] image');
      await expect(stars).toHaveCount(6);
      await svgImage(stars.first());
      await expect
        .poll(async () => {
          const widths = await stars.evaluateAll((images) =>
            images.map((image) => image.getBoundingClientRect().width),
          );
          return Math.min(...widths);
        })
        .toBeGreaterThanOrEqual(viewport.width === 390 ? 10 : 12);
      const glass = bubble.locator('[data-layer="shield_bubble"] image');
      await svgImage(glass);
      await expect
        .poll(async () => {
          const box = (await glass.boundingBox())!;
          const pawnBox = (await player
            .locator('image[data-pose="stand"]')
            .boundingBox())!;
          return box.height / pawnBox.height;
        })
        .toBeCloseTo(1.35, 1);
      const box = (await glass.boundingBox())!;
      const pawnBox = (await player
        .locator('image[data-pose="stand"]')
        .boundingBox())!;
      expect(box.width).toBeCloseTo(box.height, 0);
      expect(box.y).toBeLessThan(pawnBox.y);
      expect(box.y + box.height).toBeGreaterThan(pawnBox.y + pawnBox.height);
      expect(await read(page)).toMatchObject({
        turn: save.turn,
        boardTile: save.boardTile,
        chenxi: { mapHand: ["shield"], mapCards: { shielded: true } },
      });
      await reopen(page);
      await expect(bubble).toHaveCount(1);
      await openHand(page, "防禦");
      await hand(page)
        .getByRole("button", { name: /防護罩/ })
        .click();
      await expect(
        hand(page).getByRole("button", { name: "使用", exact: true }),
      ).toBeDisabled();
      await expect(hand(page)).toContainText("防護罩已經張開");
      await hand(page).getByRole("button", { name: "關閉" }).click();
      await shadowTurn(page);
      await expect(banner(page)).toContainText("你的防護罩擋下了「查稅」");
      await expect(bubble).toHaveCount(0);
      await reopen(page);
      await expect(roll(page)).toBeEnabled();
      await expect(bubble).toHaveCount(0);
      expect(await read(page)).toMatchObject({
        cash: save.cash,
        chenxi: { mapHand: ["shield"], mapCards: { shielded: false } },
      });
    });

    test("防護罩的亮邊清楚，球心保留棋子細節", async ({ page }) => {
      await loadPolishSave(page, city(["shield"]));
      const player = standing(page, "player");
      await svgImage(player);
      const box = (await player.boundingBox())!;
      const clip = {
        x: Math.round(box.x + box.width / 2 - 70),
        y: Math.round(box.y + box.height * 0.45 - 70),
        width: 140,
        height: 140,
      };
      const before = await page.screenshot({ clip });
      await playShield(page);
      const shield = status(pawn(page, "player"), "shield");
      await svgImage(shield.locator('[data-layer="shield_bubble"] image'));
      const stars = shield.locator('[data-layer="sparkle_white"] image');
      await expect(stars).toHaveCount(6);
      await svgImage(stars.first());
      expect(
        await shield.evaluate(
          (node) => node.getAnimations({ subtree: true }).length,
        ),
      ).toBe(0);
      const after = await page.screenshot({ clip });
      const diff = await shieldPixelDifference(page, before, after);
      expect(diff.annulus, JSON.stringify(diff)).toBeGreaterThanOrEqual(25);
      expect(diff.center, JSON.stringify(diff)).toBeLessThanOrEqual(22);
      await polishCapture(page, "shield-sphere");
    });

    test("影的護罩在棋盤邊緣依照位置和鏡頭模式顯示", async ({ page }) => {
      const save = city(["snatch"], ["waiver"]);
      save.chenxi.shadow.tile = 40;
      save.chenxi.shadow.shielded = true;
      await loadPolishSave(page, save);
      const edge = rivalShieldEdge(page);
      const overview = page.locator("#overview");
      const toggleOverview = async () => {
        if (!(await overview.isVisible()))
          await page.locator(".hud-menu-trigger").click();
        await overview.click();
      };
      if (viewport.width === 1280) {
        await expect(overview).toHaveAttribute("aria-pressed", "true");
        await expect(standing(page, "shadow")).toBeInViewport({ ratio: 1 });
        await expect(edge).toBeHidden();
        await toggleOverview();
      }
      await expect(edge).toBeVisible();
      const box = (await edge.boundingBox())!;
      const board = (await page.locator(".board-map").boundingBox())!;
      expect(box.width).toBe(36);
      expect(box.height).toBe(36);
      expect(box.x - board.x).toBeGreaterThanOrEqual(8);
      expect(box.y - board.y).toBeGreaterThanOrEqual(8);
      expect(board.x + board.width - box.x - box.width).toBeGreaterThanOrEqual(
        8,
      );
      expect(
        board.y + board.height - box.y - box.height,
      ).toBeGreaterThanOrEqual(8);
      await toggleOverview();
      await expect(edge).toBeHidden();
      await toggleOverview();
      await expect(edge).toBeVisible();

      await selectTrap(page, "搶牌");
      await confirm(page);
      await expect(status(pawn(page, "shadow"), "shield")).toHaveCount(0);
      await expect(edge).toBeHidden();

      await placeSavedRival(page, { tile: 22, shielded: true });
      await expect(standing(page, "shadow")).toBeInViewport({ ratio: 1 });
      if (viewport.width === 1280) await toggleOverview();
      await expect(edge).toBeHidden();
    });

    if (viewport.width === 390) {
      for (const motion of [true, false]) {
        test(`影升起護罩時暫時切換鏡頭（${motion ? "一般動態" : "減少動態"}）`, async ({
          page,
        }) => {
          const save = city([], ["shield"]);
          save.chenxi.shadow.tile = 40;
          await loadPolishSave(page, save, { motion });
          const player = standing(page, "player");
          const rival = standing(page, "shadow");
          await expect(player).toBeInViewport({ ratio: 1 });
          await expect(rival).not.toBeInViewport();
          await page.clock.install();
          await page.clock.pauseAt(new Date(Date.now() + 1000));
          await shadowTurn(page);
          await expect(banner(page)).toHaveText("影使用了「防護罩」");
          await expect(status(pawn(page, "shadow"), "shield")).toHaveCount(1);
          if (motion) await page.clock.runFor(500);
          await expect(rival).toBeInViewport({ ratio: 1 });
          await expect(rivalShieldEdge(page)).toBeHidden();
          await page.clock.runFor(
            mapCardTuning.shieldPeekMs - (motion ? 501 : 1),
          );
          await expect(banner(page)).toBeVisible();
          await expect(rival).toBeInViewport({ ratio: 1 });
          await page.clock.runFor(motion ? 501 : 1);
          await expect(banner(page)).toHaveCount(0);
          await expect(player).toBeInViewport({ ratio: 1 });
          await expect(rival).not.toBeInViewport();
          await page.clock.runFor(16);
          await expect(rivalShieldEdge(page)).toBeVisible();
        });
      }
    }

    test("玩家選卡、支付四維、保留回合限制與影手牌隱私", async ({ page }) => {
      const save = city(["burn", "closure"], ["waiver"]);
      save.chenxi.districts[14] = property("shadow");
      await loadPolishSave(page, save);
      await selectTrap(page, "燒牌");
      await expect(hand(page)).toContainText("代價：隨機一項四維 −10");
      await bounds(hand(page));
      await polishCapture(page, "prb-trap-hand");
      await confirm(page);
      await expect(notice(page)).toHaveText("燒掉了一張地圖卡");
      await expect(roll(page)).toBeEnabled();
      const settled = await read(page);
      expect(settled.chenxi.mapHand).toEqual(["closure"]);
      expect(settled.chenxi.shadow.mapHand).toEqual([]);
      expect(settled.stats.intellect).toBe(save.stats.intellect - 10);
      expect(settled.chenxi.mapCards.usedTurn).toBe(save.turn);
      await reopen(page);
      await openHand(page);
      await hand(page)
        .getByRole("button", { name: /停業令/ })
        .click();
      await expect(hand(page)).toContainText("這回合已出過牌");
      await expect(
        hand(page).getByRole("button", { name: "使用", exact: true }),
      ).toBeDisabled();
    });

    test("停業與股票的選項、試算與確認文案", async ({ page }) => {
      const save = city(["closure", "bearrumor", "beastaway"]);
      save.chenxi.districts[14] = property("shadow");
      save.chenxi.economy.lots[14] = lot("shadow");
      save.chenxi.stocks.market.chenguang.player = 10;
      save.chenxi.stocks.market.chenguang.shadow = 20;
      const oldMarker: string[] = [];
      page.on("request", (request) => {
        if (
          request.resourceType() === "image" &&
          request.url().includes("/markers/closed")
        )
          oldMarker.push(request.url());
      });
      await loadPolishSave(page, save);
      await selectTrap(page, "停業令");
      const districts = hand(page).getByRole("combobox", { name: "街區" });
      await expect(districts.locator("option")).toHaveText(
        "書香街二・Lv2・過路費 NT$10,000",
      );
      await expect(hand(page)).toContainText(
        "書香街二 3 回合不收過路費。代價：隨機一項四維 −20",
      );
      await polishCapture(page, "prb-target");
      await hand(page)
        .getByRole("button", { name: "取消", exact: true })
        .click();
      await hand(page)
        .getByRole("button", { name: /利空傳聞/ })
        .click();
      await hand(page)
        .getByRole("button", { name: "使用", exact: true })
        .click();
      const stocks = hand(page).getByRole("combobox", { name: "股票" });
      await expect(stocks.locator("option").first()).toHaveText(
        "晨光西町・現價 NT$100・影持 20 股",
      );
      await expect(hand(page)).toContainText("你持有 10 股，也會受影響");
      await stocks.selectOption("shuxiang");
      await expect(hand(page)).toContainText("書香街立即下跌");
      await hand(page)
        .getByRole("button", { name: "取消", exact: true })
        .click();
      await hand(page)
        .getByRole("button", { name: /停業令/ })
        .click();
      await hand(page)
        .getByRole("button", { name: "使用", exact: true })
        .click();
      await bounds(hand(page));
      await confirm(page);
      await svgImage(
        status(tile(page, 14), "closure").locator(
          '[data-layer="closure_seal"] image',
        ),
      );
      await polishCapture(page, "prb-closure");
      await reopen(page);
      await expect(status(tile(page, 14), "closure")).toHaveCount(1);
      await page.locator(".hud-menu-trigger").click();
      await expect(page.locator(".hud-rival")).toContainText("停業街區 1 塊");
      expect(oldMarker).toEqual([]);
    });

    for (const reflect of [true, false]) {
      test(`影橫幅後先問反彈鏡、${reflect ? "彈回" : "交由已張開的防護罩擋下"}`, async ({
        page,
      }) => {
        const save = city(["mirror", "shield"], ["audit"]);
        await loadPolishSave(page, save);
        await playShield(page);
        await page.clock.install({ time: new Date("2026-12-15T00:00:00Z") });
        await page.clock.pauseAt(new Date("2026-12-15T00:00:10Z"));
        await shadowTurn(page);
        await expect(banner(page)).toHaveText("影使用了「查稅」");
        await expect(banner(page).locator("img")).toBeVisible();
        await polishCapture(page, "prb-shadow-banner");
        await page.clock.fastForward(1000);
        await expect(banner(page)).toHaveCount(1);
        await page.clock.fastForward(220);
        await expect(boardDialog(page)).toContainText("要使用「反彈鏡」嗎？");
        await bounds(boardDialog(page));
        await polishCapture(page, "prb-defense");
        await use(page, reflect ? "使用" : "承受").click();
        if (reflect) {
          await expect(status(pawn(page, "player"), "mirror")).toHaveCount(1);
          await advance(page, 600);
          await expect(banner(page)).toContainText(
            "你的反彈鏡把「查稅」彈回給影",
          );
          await expect(status(page, "mirror")).toHaveCount(0);
        } else {
          await expect(boardDialog(page)).toHaveCount(0);
          await expect(banner(page)).toContainText("你的防護罩擋下了「查稅」");
        }
        await advance(page);
        await expect(roll(page)).toBeEnabled();
        const settled = await read(page);
        expect(settled.cash).toBe(save.cash);
        expect(settled.chenxi.mapHand).toEqual(reflect ? [] : ["mirror"]);
        expect(settled.chenxi.mapCards.shielded).toBe(reflect);
        await reopen(page);
        await page.locator(".hud-menu-trigger").click();
        await expect(page.locator(".hud-rival")).toContainText(
          "最近出牌：查稅",
        );
      });
    }

    test("免付令、保險單查稅與股市結算後回到玩家", async ({ page }) => {
      const save = city(["waiver", "insurance"], ["audit"]);
      save.chenxi.districts[14] = { ...property("shadow"), invested: 12000 };
      save.cash = 30001;
      await loadPolishSave(page, save, { random: 0 });
      await page.clock.install();
      await jumpPolishTile(page, 14);
      await expect(boardDialog(page)).toContainText("要使用「免付令」嗎？");
      await use(page, "使用").click();
      await expect(boardDialog(page)).toContainText("強制收購");
      await use(page, "放棄").click();
      await expect(roll(page)).toBeEnabled();
      expect((await read(page)).cash).toBe(save.cash);
      await shadowTurn(page);
      await expect(banner(page)).toContainText("影使用了「查稅」");
      await advance(page);
      await expect(boardDialog(page)).toContainText("要使用「保險單」嗎？");
      await expect(boardDialog(page)).toContainText(
        "這次損失 NT$3,000，使用後只付 NT$1,500。",
      );
      await use(page, "使用").click();
      await expect(roll(page)).toBeEnabled();
      expect((await read(page)).cash).toBe(save.cash - 1500);
    });

    test("影落點可用律師函擋下街區收購", async ({ page }) => {
      const save = city(["lawyer"]);
      save.chenxi.shadow.tile = 2;
      save.chenxi.shadow.cash = 140000;
      save.chenxi.districts[4] = property("player");
      await loadPolishSave(page, save);
      await page.clock.install();
      await shadowTurn(page);
      await expect(boardDialog(page)).toContainText("要使用「律師函」嗎？");
      await use(page, "使用").click();
      await expect(banner(page)).toContainText("擋下了強制收購");
      await advance(page);
      await expect(roll(page)).toBeEnabled();
      const settled = await read(page);
      expect(settled.chenxi.mapHand).toEqual([]);
      expect(settled.chenxi.districts[4].owner).toBe("player");
      expect(settled.cash).toBeGreaterThan(save.cash);
    });

    test("影使用靈獸出走時可用靈獸護符擋下", async ({ page }) => {
      const save = city(["beastcharm"], ["beastaway"]);
      const district = property("player");
      const station = lot("player");
      save.chenxi.districts[14] = district;
      save.chenxi.economy.lots[14] = station;
      await loadPolishSave(page, save);
      await page.clock.install();
      await shadowTurn(page);
      await expect(banner(page)).toContainText("影使用了「靈獸出走」");
      await advance(page);
      await expect(boardDialog(page)).toContainText("要使用「靈獸護符」嗎？");
      await use(page, "使用").click();
      await expect(banner(page)).toContainText("靈獸護符擋下了「靈獸出走」");
      await expect(status(tile(page, 14), "beastaway")).toHaveCount(0);
      await advance(page);
      await expect(roll(page)).toBeEnabled();
      const settled = await read(page);
      expect(settled.chenxi.mapHand).toEqual([]);
      expect(settled.chenxi.shadow.mapHand).toEqual([]);
      expect(settled.chenxi.districts[14]).toEqual(district);
      expect(settled.chenxi.economy.lots[14]).toEqual(station);
      expect(settled.cash).toBe(save.cash);
    });

    for (const motion of [true, false]) {
      test(`兩層凍結冰殼、腳底錨點、重載與解凍（${motion ? "動態" : "減少動態"}）`, async ({
        page,
      }) => {
        const save = city(["burn"]);
        save.chenxi.shadow.tile = 22;
        save.chenxi.mapCards.frozen = true;
        save.chenxi.shadow.frozen = true;
        await loadPolishSave(page, save, { motion });
        await page.clock.install();
        for (const side of ["player", "shadow"] as const) {
          const host = pawn(page, side);
          const layers = status(host, "frozen");
          await expect(layers).toHaveCount(2);
          const front = layers.filter({
            has: page.locator('[data-layer="frozen_front"]'),
          });
          const back = layers.filter({
            has: page.locator('[data-layer="frozen_back"]'),
          });
          await svgImage(front.locator('[data-layer="frozen_front"] image'));
          await svgImage(back.locator('[data-layer="frozen_back"] image'));
          await expect(front.locator('[data-layer="snowflake"]')).toHaveCount(
            8,
          );
          await expect(back.locator('[data-layer="frost_mist"]')).toHaveCount(
            1,
          );
          expect(
            await host.evaluate((node) => {
              const back = node.querySelector('[data-part="back"]')!;
              const front = node.querySelector('[data-part="front"]')!;
              const art = node.querySelector(".pawn-art")!;
              const image = back.querySelector(
                '[data-layer="frozen_back"] image',
              ) as SVGImageElement;
              const foot = new DOMPoint(0, 0).matrixTransform(
                (node as SVGGElement).getScreenCTM()!,
              );
              const anchor = new DOMPoint(
                0,
                image.y.baseVal.value +
                  (398 / 512) * image.height.baseVal.value,
              ).matrixTransform(image.getScreenCTM()!);
              return (
                Boolean(
                  back.compareDocumentPosition(art) &
                  Node.DOCUMENT_POSITION_FOLLOWING,
                ) &&
                Boolean(
                  art.compareDocumentPosition(front) &
                  Node.DOCUMENT_POSITION_FOLLOWING,
                ) &&
                Math.hypot(foot.x - anchor.x, foot.y - anchor.y) < 0.5 &&
                getComputedStyle(art).filter !== "none" &&
                getComputedStyle(front).pointerEvents === "none"
              );
            }),
          ).toBe(true);
          await expect(
            layers.locator('[data-layer="frozen_label"]'),
          ).toHaveText("凍結中");
        }
        const snapshot = (fraction: number) =>
          pawn(page, "player").evaluate((node, fraction) => {
            const animations = node
              .getAnimations({ subtree: true })
              .filter(
                (animation) =>
                  animation.effect?.getTiming().iterations === Infinity,
              );
            for (const animation of animations) {
              const { duration, delay } = animation.effect!.getTiming();
              animation.pause();
              animation.currentTime =
                (delay ?? 0) + Number(duration) * fraction;
            }
            const flake = node.querySelector('[data-layer="snowflake"]')!;
            const rect = flake.getBoundingClientRect();
            return {
              count: animations.length,
              position: [rect.x, rect.y, getComputedStyle(flake).opacity],
              keys: animations.flatMap((animation) =>
                (animation.effect as KeyframeEffect)
                  .getKeyframes()
                  .flatMap(Object.keys),
              ),
            };
          }, fraction);
        const before = await snapshot(0.2);
        await advance(page, 220);
        const after = await snapshot(0.6);
        if (motion) {
          expect(after.count).toBeGreaterThan(0);
          expect(after.position).not.toEqual(before.position);
          expect(after.keys).not.toEqual(expect.arrayContaining(["top"]));
          expect(
            after.keys.every((key) =>
              [
                "transform",
                "opacity",
                "offset",
                "computedOffset",
                "easing",
                "composite",
              ].includes(key),
            ),
          ).toBe(true);
        } else {
          expect(after.count).toBe(0);
          expect(after.position).toEqual(before.position);
        }
        await polishCapture(
          page,
          `prb-frozen-${motion ? "motion" : "reduced"}`,
        );
        await reopen(page);
        await expect(status(page, "frozen")).toHaveCount(4);
        await page.locator(".hud-menu-trigger").click();
        await expect(page.locator(".hud-rival")).toContainText("凍結中");
        await expect(page.locator("#map-hand")).toBeDisabled();
        await expect(page.locator("#map-hand")).toHaveAttribute(
          "title",
          "你被凍結了，這回合不能出牌",
        );
        await polishCapture(
          page,
          `prb-frozen-hud-${motion ? "motion" : "reduced"}`,
        );
        await page.getByRole("button", { name: "關閉選單" }).click();
        await expect(roll(page)).toHaveText("休息一回合");
        await roll(page).click();
        await expect(banner(page)).toContainText("影被凍結了，這回合沒有動作");
        await advance(page);
        await expect(roll(page)).toBeEnabled();
        await expect(status(page, "frozen")).toHaveCount(0);
        const settled = await read(page);
        expect(settled.turn).toBe(save.turn + 1);
        expect(settled.chenxi.shadow.tile).toBe(save.chenxi.shadow.tile);
        expect(settled.chenxi.stocks.lastTickTurn).toBe(save.turn + 1);
        await expect(pawn(page, "player").locator(".pawn-art")).toHaveCSS(
          "filter",
          "none",
        );
      });

      test(`靈獸出走動畫完成前保留靈獸和鎖定操作（${motion ? "動態" : "減少動態"}）`, async ({
        page,
      }) => {
        const save = city(["beastaway"]);
        save.chenxi.districts[14] = property("shadow");
        save.chenxi.economy.lots[14] = lot("shadow");
        await loadPolishSave(page, save, { motion });
        await selectTrap(page, "靈獸出走");
        await expect(
          hand(page).getByRole("combobox", { name: "駐守靈獸" }),
        ).toContainText("書香街二");
        await page.clock.install();
        await confirm(page);
        const animation = status(tile(page, 14), "beastaway");
        await expect(animation).toHaveCount(1);
        await expect(
          animation.locator('[data-layer="sparkle_gold"]'),
        ).toHaveCount(motion ? 7 : 0);
        await expect(
          animation.locator('[data-layer="beastaway_trail"]'),
        ).toHaveCount(1);
        await expect(tile(page, 14)).toHaveAttribute(
          "data-lot-owner",
          "shadow",
        );
        await expect(roll(page)).toBeDisabled();
        await expect(page.locator("#map-hand")).toBeDisabled();
        if (process.env.POLISH_SCREENSHOTS && motion)
          await animation.evaluate((root) => {
            for (const item of root.getAnimations({ subtree: true })) {
              item.pause();
              const { delay, duration } = item.effect!.getTiming();
              item.currentTime = (delay ?? 0) + Number(duration) * 0.48;
            }
          });
        await polishCapture(
          page,
          `prb-beastaway-${motion ? "motion" : "reduced"}`,
        );
        await advance(page, 2600);
        await expect(animation).toHaveCount(0);
        await expect(tile(page, 14)).not.toHaveAttribute(
          "data-lot-owner",
          "shadow",
        );
        await expect(notice(page)).toHaveText("靈獸離開了");
        await expect(roll(page)).toBeEnabled();
        expect((await read(page)).chenxi.economy.lots[14]).toBeUndefined();
      });

      test(`常駐狀態重載與漲房租用完、停業到期（${motion ? "動態" : "減少動態"}）`, async ({
        page,
      }) => {
        const save = city([], []);
        save.chenxi.mapCards.shielded = save.chenxi.shadow.shielded = true;
        save.boardTile = 34;
        save.chenxi.districts = {
          31: property("player"),
          38: property("player"),
          34: property("shadow"),
        };
        save.chenxi.shadow.tile = 29;
        save.chenxi.mapCards.closed = { 38: save.turn };
        save.chenxi.mapCards.lost = true;
        save.chenxi.mapCards.rentUp.shadow = true;
        const legacy: string[] = [];
        page.on("request", (request) => {
          if (
            request.resourceType() === "image" &&
            /markers\/(closed|rent2)/.test(request.url())
          )
            legacy.push(request.url());
        });
        await loadPolishSave(page, save, { motion });
        for (let load = 0; load < 2; load++) {
          await expect(status(page, "shield")).toHaveCount(2);
          await expect(status(page, "lost")).toHaveCount(1);
          await expect(status(tile(page, 38), "closure")).toHaveCount(1);
          await expect(status(tile(page, 38), "rentup")).toHaveCount(1);
          await expect(status(tile(page, 31), "rentup")).toHaveCount(1);
          if (load === 0) await reopen(page);
        }
        await polishCapture(page, `prb-rent-${motion ? "motion" : "reduced"}`);
        await shadowTurn(page);
        await expect(roll(page)).toBeEnabled();
        await expect(status(page, "rentup")).toHaveCount(0);
        await expect(status(page, "closure")).toHaveCount(1);
        // A normal roll advances the round; the landing preview would not.
        await roll(page).click();
        await closeDraw(page);
        await expect(roll(page)).toBeEnabled();
        await expect(status(page, "closure")).toHaveCount(0);
        expect(legacy).toEqual([]);
      });
    }

    test("玩家出牌、擲骰後影出牌，再回到玩家", async ({ page }) => {
      const save = city(["rentup", "insurance"], ["audit"]);
      save.boardTile = 19;
      save.chenxi.districts[25] = property("player");
      save.chenxi.shadow.tile = 27;
      await loadPolishSave(page, save);
      await page.clock.install();
      await selectTrap(page, "漲房租");
      await confirm(page);
      await expect(roll(page)).toBeEnabled();
      await roll(page).click();
      await closeDraw(page);
      await expect(banner(page)).toContainText("影使用了「查稅」");
      await advance(page);
      await expect(boardDialog(page)).toContainText("要使用「保險單」嗎？");
      await use(page, "使用").click();
      await expect(roll(page)).toBeEnabled();
      await expect(page.locator("dialog[open]")).toHaveCount(0);
      const next = await read(page);
      expect(next.turn).toBe(save.turn + 1);
      expect(next.cash).toBe(save.cash - 5000);
      expect(next.chenxi.mapCards.rentUp.shadow).toBe(true);
      expect(next.chenxi.mapCards.log.map(({ id }) => id)).toEqual([
        "rentup",
        "audit",
      ]);
    });

    test("晨曦市事件與空袋客各只問一次保險單", async ({ page }) => {
      const save = city(["insurance", "insurance"]);
      save.chenxi.shadow.active = false;
      save.deity = { id: "empty-bag", remainingTurns: 3 };
      save.boardTile = 4;
      await loadPolishSave(page, save, { random: 0.99 });
      await page.evaluate(() => {
        const numbers = [0, 0, 0, 0];
        Math.random = () => numbers.shift() ?? 0;
      });
      await roll(page).click();
      await expect(boardDialog(page)).toContainText(
        "這次損失 NT$300，使用後只付 NT$150。",
      );
      await use(page, "使用").click();
      await expect(boardDialog(page)).toContainText("空袋客");
      await use(page, "確定").click();
      await closeDraw(page);
      await expect(roll(page)).toBeEnabled();
      expect((await read(page)).cash).toBe(save.cash - 150);
      await page.evaluate(() => {
        const numbers = [0.9, 0.1875, 0.3];
        Math.random = () => numbers.shift() ?? 0;
      });
      await jumpPolishTile(page, 18);
      const choice = page.locator(".activity-dialog[open]");
      await expect(choice.locator(".event-label")).toHaveText("選擇事件");
      await expect(choice.locator("#activity-title")).toHaveText(
        "手機分期帳單",
      );
      await choice.getByRole("button", { name: /一次繳清/ }).click();
      await expect(boardDialog(page)).toContainText("要使用「保險單」嗎？");
      const detail = await boardDialog(page)
        .locator(".board-detail")
        .innerText();
      const amount = Number(
        detail.match(/NT\$([\d,]+)/)?.[1].replaceAll(",", ""),
      );
      expect(amount).toBeGreaterThan(0);
      await use(page, "承受").click();
      const event = page.locator(".event-dialog[open]");
      await expect(event).toContainText("手機分期帳單");
      await expect(event).toContainText("你：現金 −4,000");
      await event.getByRole("button", { name: "確定", exact: true }).click();
      await dismissQuestBoard(page);
      await expect(roll(page)).toBeEnabled();
      const settled = await read(page);
      expect(
        settled.chenxi.mapHand.filter((id) => id === "insurance"),
      ).toHaveLength(1);
      expect(settled.cash).toBe(save.cash - 150 - amount);
    });

    test("影的護罩跨回合和讀檔保留，擋下搶牌後消失", async ({ page }) => {
      const save = city(["snatch"], ["shield", "waiver"]);
      save.boardTile = 20;
      save.deity = { id: "lost-envoy", remainingTurns: 3 };
      await loadPolishSave(page, save);
      const shield = status(pawn(page, "shadow"), "shield");
      await expect(shield).toHaveCount(0);
      await shadowTurn(page);
      await expect(banner(page)).toHaveText("影使用了「防護罩」");
      await expect(shield).toHaveCount(1);
      await expect(roll(page)).toBeEnabled();
      await expect(shield).toHaveCount(1);

      await roll(page).click();
      await expect(pawn(page, "player")).toHaveAttribute("data-tile", "21");
      await closeDraw(page);
      await expect(roll(page)).toBeEnabled();
      await expect(shield).toHaveCount(1);

      await shadowTurn(page);
      await expect(roll(page)).toBeEnabled();
      await expect(shield).toHaveCount(1);
      await reopen(page);
      await expect(shield).toHaveCount(1);
      await expect(
        status(pawn(page, "shadow"), "shield").locator(
          '[data-layer="sparkle_white"] image',
        ),
      ).toHaveCount(6);
      expect((await read(page)).chenxi.shadow).toMatchObject({
        shielded: true,
        mapHand: ["waiver"],
      });

      await selectTrap(page, "搶牌");
      await confirm(page);
      await expect(notice(page)).toContainText("影的防護罩擋下了「搶牌」");
      await expect(roll(page)).toBeEnabled();
      await expect(shield).toHaveCount(0);
      await expect(rivalShieldEdge(page)).toBeHidden();
      expect((await read(page)).chenxi.shadow.shielded).toBe(false);
    });

    test("影的靈獸出走在動畫後送回玩家的靈獸之家", async ({ page }) => {
      const save = city([], ["beastaway"]);
      save.chenxi.districts[14] = property("player");
      save.chenxi.economy.lots[14] = lot("player");
      await loadPolishSave(page, save);
      await page.clock.install();
      await shadowTurn(page);
      await expect(banner(page)).toContainText("影使用了「靈獸出走」");
      await advance(page);
      await expect(status(tile(page, 14), "beastaway")).toHaveCount(1);
      await advance(page, 1000);
      await expect(banner(page)).toContainText("靈獸離開了");
      await advance(page);
      await expect(roll(page)).toBeEnabled();
      const settled = await read(page);
      expect(settled.chenxi.economy.lots[14]).toBeUndefined();
      expect(settled.chenxi.economy.beastHouse).toContainEqual(
        expect.objectContaining({ id: "b20" }),
      );
    });

    test("冰殼載入失敗仍有淡藍外框、霜色與凍結文字", async ({ page }) => {
      await page.route(/frozen_(back|front)(-[\w-]+)?\.webp/, (route) =>
        route.request().resourceType() === "image"
          ? route.abort()
          : route.continue(),
      );

      const save = city(["burn"]);
      save.chenxi.mapCards.frozen = true;
      await loadPolishSave(page, save);
      await expect(
        pawn(page, "player").locator(".map-status-frozen-outline"),
      ).toHaveCount(1);
      await expect(
        pawn(page, "player").locator('[data-layer="frozen_label"]'),
      ).toHaveText("凍結中");
      await expect(pawn(page, "player").locator(".pawn-art")).not.toHaveCSS(
        "filter",
        "none",
      );
      await roll(page).click();
      await expect(roll(page)).toBeEnabled();
      await expect(status(page, "frozen")).toHaveCount(0);
      await expect(pawn(page, "player").locator(".pawn-art")).toHaveCSS(
        "filter",
        "none",
      );
    });

    test("影出迷路後問號持續到玩家自己走完，整回合仍可操作", async ({
      page,
    }) => {
      const save = city(["burn"], ["lost", "waiver"]);
      save.boardTile = 8;
      save.chenxi.shadow.tile = 21;
      save.chenxi.districts[7] = property("shadow");
      await loadPolishSave(page, save);
      await page.clock.install();
      await selectTrap(page, "燒牌");
      await hand(page)
        .getByRole("button", { name: "取消", exact: true })
        .click();
      await hand(page)
        .getByRole("button", { name: "關閉", exact: true })
        .click();
      await shadowTurn(page);
      await expect(banner(page)).toContainText("影使用了「迷路」");
      await advance(page);
      await expect(roll(page)).toBeEnabled();
      await expect(status(pawn(page, "player"), "lost")).toHaveCount(1);
      expect((await read(page)).boardTile).toBe(5);
      // 5 + 2 lands on the shadow district and prompts for toll.
      await roll(page).click();
      await expect(boardDialog(page)).toContainText("過路費");
      await use(page, "確定").click();
      await expect(boardDialog(page)).toContainText("強制收購");
      await use(page, "放棄").click();
      await expect(roll(page)).toBeEnabled();
      await expect(status(pawn(page, "player"), "lost")).toHaveCount(0);
    });
  });
}
