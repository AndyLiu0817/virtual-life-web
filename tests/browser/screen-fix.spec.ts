import { experiencedCity } from "./tutorial-fixtures";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { chooseClub } from "../../src/game/clubs";
import { createSave, exportSave, type Save } from "../../src/game/saves";
import { enterSchool } from "../../src/game/school";

const slot = "virtual-life-web:v3:slot:0";
const profile = createSave({
  name: "小晴",
  gender: "girl",
  birthday: { month: 5, day: 13 },
  bloodType: "A",
});
const junior = chooseClub(profile, "junior", "study");
const high = {
  ...enterSchool(junior, "high"),
  stageIntroSeen: ["high"],
} satisfies Partial<Save>;
const university = chooseClub(
  {
    ...enterSchool(chooseClub(high, "high"), "university"),
    stageIntroSeen: ["high", "university"],
  },
  "university",
);
const city = experiencedCity({
  ...junior,
  stage: "graduated",
  education: "university",
  ending: "universityGraduate",
});
const start = (page: Page) => page.getByRole("button", { name: "開始新人生" });
const resume = (page: Page) => page.getByRole("button", { name: "繼續遊戲" });
const extras = (page: Page) => page.locator(".title-extras summary");
const roll = (page: Page) => page.locator("#roll");
const dialog = (page: Page) => page.locator("dialog:modal");
const button = (container: Page | Locator, name: string | RegExp) =>
  container.getByRole("button", { name, exact: typeof name === "string" });
async function store(page: Page, save: Save) {
  await page.evaluate(
    ({ slot, save }) => localStorage.setItem(slot, JSON.stringify(save)),
    { slot, save },
  );
}
async function load(page: Page, save: Save, search = "") {
  if (page.url() === "about:blank")
    await page.goto("/", { waitUntil: "commit" });
  await store(page, save);
  await page.goto(`/${search}`);
  await resume(page).click();
  await page.locator("#use-0").click();
}
async function shot(page: Page, scene: string) {
  const dir = process.env.SCREEN_FIX_SCREENSHOTS;
  if (!dir) return;
  await page.locator("img:visible").evaluateAll(async (images) => {
    await Promise.allSettled(
      images.map((img) => (img as HTMLImageElement).decode()),
    );
  });
  const { width, height } = page.viewportSize()!;
  await page.screenshot({
    path: `${dir}/${scene}-${width < height ? "portrait" : "landscape"}-${width}x${height}.jpg`,
    quality: 88,
    animations: "disabled",
  });
}
async function clearOfHud(page: Page, choice: Locator) {
  await choice.scrollIntoViewIfNeeded();
  await expect(choice).toBeInViewport({ ratio: 1 });
  const box = (await choice.boundingBox())!;
  for (const hud of [roll(page), page.locator(".hud-menu-trigger")]) {
    const bounds = (await hud.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(bounds.y);
  }
  if (await choice.isEnabled()) await choice.click({ trial: true });
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 720 },
]) {
  const portrait = viewport.width < viewport.height;
  test.describe(`畫面打磨 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, reducedMotion: "reduce" });
    test.describe.configure({ timeout: 60_000 });

    test("標題、鍵盤小選單、彈窗、畫廊與存檔列表", async ({ page }) => {
      await page.goto("/");
      await expect(start(page)).toBeVisible();
      await expect(resume(page)).toHaveCount(0);
      await shot(page, "title-empty");
      await extras(page).focus();
      await page.keyboard.press("Enter");
      await expect(button(page, "音訊設定")).toBeVisible();
      await expect(button(page, "除錯：前往晨曦市")).toHaveCount(0);
      await page.keyboard.press("Tab");
      await expect(button(page, "記憶畫廊")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(extras(page)).toBeFocused();
      await expect(button(page, "音訊設定")).toBeHidden();
      await store(page, junior);
      await page.reload();
      await expect(resume(page)).toBeVisible();
      await shot(page, "title-saved");
      await extras(page).click();
      await shot(page, "title-extras");
      await button(page, "音訊設定").click();
      await expect(dialog(page)).toBeVisible();
      const backdrop = await dialog(page).evaluate(
        (el) => getComputedStyle(el, "::backdrop").backdropFilter,
      );
      expect(backdrop).toBe("blur(4px)");
      for (const behind of [
        page.locator("#start"),
        page.locator("#continue"),
        extras(page),
      ]) {
        const box = (await behind.boundingBox())!;
        expect(
          await behind.evaluate(
            (el, { x, y }) => el.contains(document.elementFromPoint(x, y)),
            {
              x: box.x + box.width / 2,
              y: box.y + box.height / 2,
            },
          ),
        ).toBe(false);
      }
      await shot(page, "audio");
      await page.keyboard.press("Escape");
      await expect(dialog(page)).toHaveCount(0);
      await button(page, "記憶畫廊").click();
      await expect(dialog(page).locator(".story-shelf")).toHaveCount(3);
      const shelves = await dialog(page).locator(".story-shelf").all();
      for (const [index, shelf] of shelves.entries()) {
        const cards = shelf.locator(".story-postcard");
        await expect(cards).toHaveCount([5, 6, 5][index]);
        for (const card of await cards.all()) {
          await card.evaluate((element) =>
            element.scrollIntoView({ block: "center" }),
          );
          await expect(card).toBeInViewport({ ratio: 1 });
        }
      }
      await dialog(page).evaluate((element) => {
        element.scrollTop = 0;
      });
      await shot(page, "gallery-empty");
      await page.keyboard.press("Escape");
      const chooser = page.waitForEvent("filechooser");
      await button(page, "匯入存檔").click();
      await (
        await chooser
      ).setFiles({
        name: "小晴.json",
        mimeType: "application/json",
        buffer: Buffer.from(exportSave(junior)),
      });
      await expect(page.locator(".slot-list li")).toHaveCount(4);
      await expect(button(page, "匯入")).toHaveCount(4);
      await shot(page, "slots-import");
      await button(page, "返回").click();
      await resume(page).click();
      await expect(page.locator(".slot-list li")).toHaveCount(4);
      await expect(button(page, "讀取")).toHaveCount(1);
      await expect(button(page, "匯出")).toHaveCount(1);
      await expect(page.locator(".slot-list").getByText("空白")).toHaveCount(3);
      await shot(page, "slots-load");
    });

    for (const gender of ["boy", "girl"] as const) {
      test(`晨曦市開場 ${gender}、選靈獸與轉職樹`, async ({ page }) => {
        await load(page, {
          ...city,
          gender,
          chenxi: {
            ...city.chenxi,
            story: { ...city.chenxi.story, awakened: true },
          },
        });
        await expect(dialog(page)).toContainText(
          "大學的日子告一段落，你提著行李走進晨曦市。",
        );
        await expect(dialog(page)).toContainText(
          "這裡比校園熱鬧，也比校園陌生。",
        );
        await expect(dialog(page)).toContainText(
          "先找到落腳的地方，新的生活就要開始了。",
        );
        await expect(dialog(page).locator("img")).toHaveAttribute(
          "src",
          new RegExp(`${gender}-intro\\.webp`),
        );
        await shot(page, `chenxi-intro-${gender}`);
        await button(dialog(page), "確定").click();
        await expect(dialog(page)).toContainText("選擇你的靈獸");
        await page.keyboard.press("Escape");
        await expect(dialog(page)).toContainText("選擇你的靈獸");
        await button(dialog(page), /^爍芯/).click();
        await expect(roll(page)).toBeEnabled();
        await page.reload();
        await resume(page).click();
        await page.locator("#use-0").click();
        await expect(roll(page)).toBeEnabled();
        await expect(dialog(page)).toHaveCount(0);
        await page.locator(".hud-menu-trigger").click();
        await button(page, "轉職樹").click();
        const tree = dialog(page);
        const close = button(tree, "關閉");
        await expect(tree).toBeInViewport({ ratio: 1 });
        await expect(close).toBeInViewport({ ratio: 1 });
        if (gender === "girl") await shot(page, "job-tree-top");
        const list = tree.getByRole("region", { name: "職業清單" });
        await list.focus();
        await page.keyboard.press("End");
        await expect(list.locator("li").last()).toBeInViewport({ ratio: 1 });
        await expect(close).toBeInViewport({ ratio: 1 });
        if (gender === "girl") await shot(page, "job-tree-bottom");
        await close.click();
      });
    }

    test("長名與短名的棋盤資訊欄", async ({ page }) => {
      await load(page, junior);
      await expect(roll(page)).toBeEnabled();
      const status = page.locator(".board-status");
      const short = (await status.boundingBox())!.height;
      await shot(page, "hud-short");
      const name = "小晴晴晴晴晴晴晴晴晴晴晴晴晴晴晴晴晴晴晴";
      await load(page, { ...junior, name });
      await expect(page.locator("#character-name")).toHaveAttribute(
        "title",
        name,
      );
      expect(
        Math.abs((await status.boundingBox())!.height - short),
      ).toBeLessThanOrEqual(2);
      for (const amount of [".hud-turn dd", ".hud-cash dd"]) {
        await expect(page.locator(amount)).toBeInViewport({ ratio: 1 });
        await expect(page.locator(amount)).toHaveText(/\d/);
      }
      await shot(page, "hud-long");
    });

    test("高中換社隱藏棋盤操作列", async ({ page }) => {
      await load(page, high);
      await expect(dialog(page)).toContainText("高中換社");
      await expect(roll(page)).toBeHidden();
      await shot(page, "high-club");
      await button(dialog(page), /保留/).click();
      await expect(roll(page)).toBeEnabled();
      await shot(page, "high-club-after");
    });

    test("小考、福利社與大學選對象可操作最後一項", async ({ page }) => {
      await page.addInitScript(() => {
        Math.random = () => 0.1;
      });
      await load(page, { ...junior, boardTile: 3, previousTile: 2 });
      await roll(page).click();
      await button(page, /沿外圈/).click();
      const last = page.locator(".assessment-option").last();
      await expect(last).toBeVisible();
      if (portrait) await clearOfHud(page, last);
      await shot(page, "quiz");
      await last.click();
      await expect(roll(page)).toBeDisabled();
      await load(page, { ...chooseClub(high, "high"), cash: 10000 });
      await roll(page).click();
      const bag = button(dialog(page), /校慶福袋/);
      await expect(bag).toBeVisible();
      if (portrait) await clearOfHud(page, bag);
      else await bag.scrollIntoViewIfNeeded();
      await shot(page, "shop");
      await load(page, university);
      await roll(page).click();
      const decline = button(dialog(page), "先不要");
      await expect(decline).toBeVisible();
      if (portrait) await clearOfHud(page, decline);
      await shot(page, "university-love");
    });

    test("大賽最後一項與接水果單一計分", async ({ page }) => {
      await page.addInitScript(() => {
        Math.random = () => 0.08;
      });
      await load(page, { ...junior, turn: 7 });
      const sprint = button(dialog(page), /衝刺擂台/);
      await expect(sprint).toBeVisible();
      if (portrait) await clearOfHud(page, sprint);
      await shot(page, "contest");
      await page.addInitScript(() => {
        let calls = 0;
        Math.random = () => (++calls <= 3 ? 0.08 : 0.8125);
      });
      await load(page, junior);
      await roll(page).click();
      await expect(dialog(page)).toContainText("接水果");
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now() + 1_000));
      await button(dialog(page), "開始").click();
      await page.clock.runFor(1_100);
      await expect(dialog(page).locator(".mg-score")).toHaveText(/接到/);
      await expect(dialog(page).locator(".mg-signboard")).toHaveCount(0);
      await expect(dialog(page).locator(".mg-falling").first()).toBeVisible();
      await shot(page, "catch");
    });

    test("大學畢業結算的比賽名稱與評語不斷字", async ({ page }) => {
      await load(page, {
        ...university,
        stage: "graduated",
        ending: "universityGraduate",
        competitions: [
          {
            stage: "university",
            matchNumber: 1,
            event: "style",
            rank: 1,
            score: 450,
          },
        ],
      });
      await button(page, "查看結算").click();
      await button(dialog(page), "繼續").click();
      await expect(
        page.getByRole("heading", { name: "大學畢業結算" }),
      ).toBeVisible();
      const summary = page.locator(".graduation-details");
      const style = summary.getByText(/風采秀/).first();
      await expect(style).toBeVisible();
      const lineHeight = await style.evaluate((element) =>
        parseFloat(getComputedStyle(element).lineHeight),
      );
      expect((await style.boundingBox())!.height).toBeLessThanOrEqual(
        lineHeight + 1,
      );
      await shot(page, "graduation");
    });
  });
}

for (const [width, height] of [
  [390, 844],
  [360, 780],
  [1280, 720],
  [1280, 800],
]) {
  test(`「其他」選單避開標題與主要操作（${width}×${height}）`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(start(page)).toBeVisible();
    await store(page, junior);
    await page.reload();
    await expect(resume(page)).toBeVisible();
    await extras(page).click();
    const panel = page.locator(".title-extras-actions");
    await expect(panel).toBeInViewport({ ratio: 1 });
    const menu = (await panel.boundingBox())!;
    for (const element of [
      page.locator(".brand img"),
      start(page),
      resume(page),
    ]) {
      const box = (await element.boundingBox())!;
      expect(
        menu.x + menu.width <= box.x ||
          box.x + box.width <= menu.x ||
          menu.y + menu.height <= box.y ||
          box.y + box.height <= menu.y,
      ).toBe(true);
    }
    for (const option of await panel.getByRole("button").all()) {
      expect((await option.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await shot(page, "title-extras");

    await button(panel, "音訊設定").click();
    await expect(dialog(page)).toBeVisible();
    const summary = (await extras(page).boundingBox())!;
    await page.mouse.click(
      summary.x + summary.width / 2,
      summary.y + summary.height / 2,
    );
    await expect(dialog(page)).toBeVisible();
    await expect(page.locator("details.title-extras")).toHaveJSProperty(
      "open",
      true,
    );
  });
}
