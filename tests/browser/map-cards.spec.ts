import { expect, test, type Locator, type Page } from "@playwright/test";
import { bossFixture } from "../boss-fixtures";
import {
  jumpPolishTile,
  loadPolishSave,
  polishCapture,
  startPolishBoss,
} from "./polish-fixtures";

const sizes = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];
const readSave = (page: Page) =>
  page.evaluate(() =>
    JSON.parse(localStorage.getItem("virtual-life-web:v3:slot:0")!),
  );
const trackPanel = (page: Page) =>
  page.getByRole("dialog", { name: "地圖卡手牌" });
const playButton = (page: Page) => page.locator("#map-hand");
async function openMapHand(page: Page) {
  const { width, height } = page.viewportSize()!;
  if (height > width) {
    await page.locator(".hud-menu-trigger").click();
    await expect(page.locator("#hud-menu #map-hand")).toBeVisible();
  } else {
    await expect(page.locator(".hud-menu-buttons #map-hand")).toBeVisible();
  }
  await playButton(page).click();
  await expect(page.locator("#hud-menu")).toBeHidden();
}

async function bounds(locator: Locator) {
  const box = (await locator.boundingBox())!;
  const { width, height } = locator.page().viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(height + 1);
}

for (const viewport of sizes) {
  test.describe(`地圖卡 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    test("商店分頁、類別篩選、購買與影的地圖卡張數", async ({ page }) => {
      const save = bossFixture();
      save.cash = 100000;
      save.chenxi.shadow.active = true;
      save.chenxi.shadow.mapHand = ["shield", "backtrack"];
      await loadPolishSave(page, save, { random: 0.75 });
      await page.locator("[aria-controls=hud-menu]:visible").first().click();
      await expect(page.locator(".hud-rival")).toContainText("影的地圖卡 2 張");
      await expect(page.locator(".hud-rival .map-card-back img")).toBeVisible();
      await page.getByRole("button", { name: "關閉選單" }).click();
      await jumpPolishTile(page, 15);
      const shop = page.getByRole("dialog", { name: "晨曦道具店" });
      await bounds(shop);
      const tabs = shop.getByRole("navigation", { name: "商品分類" });
      expect(await tabs.getByRole("button").allTextContents()).toEqual([
        "回復道具",
        "裝備",
        "戰鬥卡",
        "地圖卡",
      ]);
      const tabYs = await tabs
        .getByRole("button")
        .evaluateAll((nodes) =>
          nodes.map((node) => node.getBoundingClientRect().top),
        );
      expect(new Set(tabYs).size).toBe(1);
      await tabs.getByRole("button", { name: "戰鬥卡", exact: true }).click();
      await expect(shop.locator("[data-gacha]")).toHaveCount(5);
      await expect(shop.locator("[data-map-card-id]")).toHaveCount(0);
      await tabs.getByRole("button", { name: "地圖卡", exact: true }).click();
      await expect(shop.locator("[data-map-card-id]")).toHaveCount(6);
      await expect(shop.locator("[data-card-id]")).toHaveCount(0);
      await polishCapture(page, "map-cards-shop");
      const filters = shop.locator(".chenxi-shop-filters");
      for (const name of ["移動", "陷害", "防禦", "全部"]) {
        const filter = filters.getByRole("button", { name, exact: true });
        await filter.click();
        await expect(filter).toHaveAttribute("aria-pressed", "true");
        if (name !== "全部") {
          await expect(
            shop.locator(
              `article [data-category]:not([data-category="${name}"])`,
            ),
          ).toHaveCount(0);
          if (!(await shop.locator("article").count()))
            await expect(
              shop.getByText("這個類別目前沒有上架商品"),
            ).toBeVisible();
        }
      }
      const first = shop.locator("article").first();
      const id = await first
        .locator("[data-map-card-id]")
        .getAttribute("data-map-card-id");
      const owned = save.chenxi.mapHand.filter((card) => card === id).length;
      await first.getByRole("button", { name: "購買" }).click();
      await expect(first).toContainText(`持有 ${owned + 1}`);
      expect((await readSave(page)).chenxi.mapHand).toEqual([
        ...save.chenxi.mapHand,
        id,
      ]);
      expect((await readSave(page)).chenxi.hand).toEqual(save.chenxi.hand);
    });

    test("手牌、定心骰預覽、就位保存、收回、順風鞋擲骰", async ({ page }) => {
      const save = bossFixture();
      save.boardTile = 1;
      save.chenxi.shadow.active = true;
      save.chenxi.shadow.mapHand = ["shield"];
      save.chenxi.mapHand = [
        "swiftshoes",
        "swiftshoes",
        "fixeddice",
        "shield",
        "mirror",
        "burn",
      ];
      await loadPolishSave(page, save);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(viewport.width);
      await bounds(page.locator("#roll"));
      await openMapHand(page);
      const panel = trackPanel(page);
      await bounds(panel);
      await expect(panel.locator("img")).toHaveCount(2);
      await expect
        .poll(() =>
          panel
            .locator("img")
            .evaluateAll((images) =>
              images.every((img) => (img as HTMLImageElement).naturalWidth > 0),
            ),
        )
        .toBe(true);
      await expect(panel.getByText("×2")).toBeVisible();
      await polishCapture(page, "map-cards-hand");
      await panel.getByRole("button", { name: "防禦", exact: true }).click();
      await panel.getByRole("button", { name: /防護罩/ }).click();
      const use = panel.getByRole("button", { name: "使用", exact: true });
      await expect(use).toBeEnabled();
      await panel.getByRole("button", { name: /反彈鏡/ }).click();
      await expect(
        panel.getByText("防禦卡不能主動使用，被打到時會自動詢問你。"),
      ).toBeVisible();
      await expect(use).toBeDisabled();
      await panel.getByRole("button", { name: "陷害", exact: true }).click();
      await panel.getByRole("button", { name: /燒牌/ }).click();
      await expect(use).toBeEnabled();
      await panel.getByRole("button", { name: "移動", exact: true }).click();
      await panel.getByRole("button", { name: /定心骰/ }).click();
      await panel.getByRole("button", { name: "使用", exact: true }).click();
      await panel.getByRole("combobox", { name: "步數" }).selectOption("12");
      await expect(panel.locator("output")).toContainText("落在：");
      await bounds(panel);
      await page.keyboard.press("Escape");
      const arm = async () => {
        await panel.getByRole("button", { name: /順風鞋/ }).click();
        await page.keyboard.press("Enter");
        await panel.getByRole("button", { name: "確定使用" }).click();
        await expect(page.locator("#map-armed")).toContainText("順風鞋 ＋3");
      };
      await arm();
      await page.reload();
      await page.getByRole("button", { name: "繼續遊戲", exact: true }).click();
      await page.locator("#use-0").click();
      const armed = page.locator("#map-armed");
      await expect(armed).toBeVisible();
      expect((await readSave(page)).chenxi.mapCards.usedTurn).toBe(save.turn);
      await armed.click();
      await expect(armed).toBeHidden();
      expect(
        (await readSave(page)).chenxi.mapHand.filter(
          (id: string) => id === "swiftshoes",
        ),
      ).toHaveLength(2);
      await openMapHand(page);
      await arm();
      await page.locator("#roll").click();
      const draw = page.getByRole("dialog", { name: "抽到戰鬥卡" });
      await expect(draw).toContainText("獲得「暴擊」（D）");
      await bounds(draw);
      await draw.getByRole("button", { name: "確定", exact: true }).click();
      await expect.poll(async () => (await readSave(page)).boardTile).toBe(6);
      await expect(armed).toBeHidden();
    });

    test("64 張卡在小卡與放大版的標題、插圖和徽章", async ({ page }) => {
      await page.goto("/");
      await page.evaluate(async () => {
        const battleUrl = "/src/battle-card-face.ts",
          mapUrl = "/src/map-card-face.ts";
        const battleData = "/src/data/battle-cards.ts",
          mapData = "/src/data/map-cards.ts";
        const [
          { cardFace, cardThumbnail, cardRim },
          { mapCardFace },
          { basicAttackIds, battleCards, cardIds },
          { mapCardIds },
        ] = await Promise.all([
          import(battleUrl),
          import(mapUrl),
          import(battleData),
          import(mapData),
        ]);
        const samples = document.createElement("section");
        samples.id = "card-samples";
        samples.style.cssText =
          "position:fixed;inset:0;z-index:100;background:white;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(66px,1fr));";
        samples.innerHTML =
          [false, true]
            .map(
              (large) =>
                [...cardIds, ...basicAttackIds]
                  .map((id: string) => {
                    const card = battleCards[id];
                    return `<span class="battle-card-face map-card ${large ? "map-card-large" : ""}" data-category="戰鬥" data-grade="${card.grade}" style="width:${large ? 240 : 66}px;--card-rim:${cardRim[card.element]}">${cardFace(id)}</span>`;
                  })
                  .join("") +
                mapCardIds
                  .map(
                    (id: string) =>
                      `<div style="width:${large ? 240 : 66}px">${mapCardFace(id, large)}</div>`,
                  )
                  .join(""),
            )
            .join("") + cardThumbnail("power");
        document.body.append(samples);
      });
      const cards = page.locator("#card-samples .battle-card-face");
      await expect(cards).toHaveCount(128);
      await expect
        .poll(() =>
          cards
            .locator("img")
            .evaluateAll((images) =>
              images.every((img) => (img as HTMLImageElement).naturalWidth > 0),
            ),
        )
        .toBe(true);
      const problems = await cards.evaluateAll((nodes) =>
        nodes.flatMap((card) => {
          const heading = card.querySelector(".battle-card-heading")!;
          const name = heading.querySelector("strong")!,
            badge = heading.querySelector(".map-card-grade")!;
          const text = document.createRange();
          text.selectNodeContents(name);
          const nameBox = text.getBoundingClientRect(),
            gradeBox = badge.getBoundingClientRect(),
            headBox = heading.getBoundingClientRect();
          const icon = heading.querySelector("img");
          const battle = card.getAttribute("data-category") === "戰鬥";
          return nameBox.right > gradeBox.left + 0.5 ||
            nameBox.left <
              (icon?.getBoundingClientRect().right ?? headBox.left) - 0.5 ||
            gradeBox.right > headBox.right + 0.5 ||
            text.getClientRects().length !== 1 ||
            battle !== !!icon ||
            card.querySelector(".battle-card-element")
            ? [`${name.textContent} ${gradeBox.width} ${headBox.width}`]
            : [];
        }),
      );
      expect(problems).toEqual([]);
      await expect(
        page.locator(
          "#card-samples .battle-card-thumbnail .battle-card-element",
        ),
      ).toHaveCount(1);
    });

    test("雙擲可挑第二次結果，定心骰走路可領起點獎勵", async ({ page }) => {
      const save = bossFixture();
      save.boardTile = 1;
      save.chenxi.mapHand = ["twinroll", "fixeddice"];
      await loadPolishSave(page, save);
      const play = async (name: RegExp) => {
        await openMapHand(page);
        const panel = trackPanel(page);
        await panel.getByRole("button", { name }).click();
        await panel.getByRole("button", { name: "使用", exact: true }).click();
        return panel;
      };
      await (
        await play(/雙擲/)
      )
        .getByRole("button", { name: "確定使用" })
        .click();
      await page.evaluate(() => {
        const dice = [0, 0, 0, 0.5];
        Math.random = () => dice.shift() ?? 0;
      });
      await page.locator("#roll").click();
      const choose = page.getByRole("dialog", { name: "雙擲", exact: true });
      await choose.getByRole("button", { name: /第二次.*5 點/ }).click();
      const draw = page.getByRole("dialog", { name: "抽到戰鬥卡" });
      await draw.getByRole("button", { name: "確定" }).click();
      await expect.poll(async () => (await readSave(page)).boardTile).toBe(6);
      await expect
        .poll(async () => (await readSave(page)).turn)
        .toBe(save.turn + 1);
      await expect(page.locator("#roll")).toBeEnabled();

      // Place an existing save just before the start to exercise forward walking.
      await page.evaluate(() => {
        const key = "virtual-life-web:v3:slot:0";
        const save = JSON.parse(localStorage.getItem(key)!);
        save.boardTile = 46;
        save.previousTile = 45;
        localStorage.setItem(key, JSON.stringify(save));
      });
      await page.reload();
      await page.getByRole("button", { name: "繼續遊戲", exact: true }).click();
      await page.locator("#use-0").click();
      const panel = await play(/定心骰/);
      await expect(panel.locator("output")).toContainText("起點");
      await panel.getByRole("button", { name: "確定使用" }).click();
      await page
        .getByRole("dialog", { name: "靈獸升級" })
        .getByRole("button", { name: "確定", exact: true })
        .click();
      await expect
        .poll(async () => (await readSave(page)).turn)
        .toBe(save.turn + 2);
      await expect(page.locator("#notice")).toContainText(
        "經過起點・獲得地圖卡「順風鞋」（D）",
      );
      expect((await readSave(page)).boardTile).toBe(0);
      expect((await readSave(page)).chenxi.mapHand).toEqual(["swiftshoes"]);
    });

    test("三張傳送卡保留落點結算並跳過擲骰", async ({ page }) => {
      const save = bossFixture();
      save.boardTile = 8;
      save.cash = 10000;
      save.chenxi.mapHand = ["backdoor", "homing", "metropass"];
      save.chenxi.hp = 1;
      await loadPolishSave(page, save);
      const confirm = async (name: RegExp) => {
        await openMapHand(page);
        const panel = trackPanel(page);
        await panel.getByRole("button", { name }).click();
        await panel.getByRole("button", { name: "使用", exact: true }).click();
        if (await panel.locator("[data-destination]").count()) {
          await panel
            .getByRole("combobox", { name: "職業格" })
            .selectOption("12");
        }
        await panel.getByRole("button", { name: "確定使用" }).click();
      };
      await confirm(/通勤月票/);
      await page
        .getByRole("dialog", { name: "西町站" })
        .getByRole("button", { name: /天星站/ })
        .click();
      await expect.poll(async () => (await readSave(page)).boardTile).toBe(37);
      await confirm(/巷弄暗門/);
      const salary = page.getByRole("dialog", { name: /薪水/ });
      await salary.getByRole("button", { name: "不轉職、看升遷" }).click();
      const promotion = page.getByRole("dialog", { name: /升職/ });
      await promotion
        .getByRole("button", { name: "確定", exact: true })
        .click();
      await expect
        .poll(async () => {
          const current = await readSave(page);
          return { tile: current.boardTile, turn: current.turn };
        })
        .toEqual({ tile: 12, turn: save.turn + 2 });
      await confirm(/歸巢/);
      await expect.poll(async () => (await readSave(page)).boardTile).toBe(0);
      expect((await readSave(page)).chenxi.mapHand).toEqual([]);
      expect((await readSave(page)).chenxi.hp).toBeNull();
      await expect(page.locator("#dice-total")).toHaveText("");
    });

    test("補擲存檔重整後結算並且只加一回合", async ({ page }) => {
      const save = bossFixture();
      save.boardTile = 4;
      save.chenxi.mapCards = {
        ...save.chenxi.mapCards,
        usedTurn: save.turn,
        extraRoll: true,
      };
      await loadPolishSave(page, save);
      const draw = page.getByRole("dialog", { name: "抽到戰鬥卡" });
      await expect(draw).toBeVisible();
      await draw.getByRole("button", { name: "確定", exact: true }).click();
      await expect
        .poll(async () => ({
          turn: (await readSave(page)).turn,
          tile: (await readSave(page)).boardTile,
        }))
        .toEqual({ turn: save.turn + 1, tile: 6 });
      expect((await readSave(page)).chenxi.mapCards.extraRoll).toBe(false);
    });

    test("魔王戰手牌可見", async ({ page }) => {
      const save = bossFixture();
      save.chenxi.hand = [
        "power",
        "blaze",
        "firstaid",
        "galestep",
        "earthward",
        "thunderrush",
        "judgment",
        "charge",
      ];
      await loadPolishSave(page, save);
      await startPolishBoss(page);
      await expect(page.locator(".hunter-hand .map-card-el")).toHaveCount(8);
      await polishCapture(page, "map-cards-battle-hand");
    });
  });
}
