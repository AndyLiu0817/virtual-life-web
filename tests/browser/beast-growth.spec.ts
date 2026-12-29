import { experiencedCity } from "./tutorial-fixtures";
import { dismissQuestBoard } from "./polish-fixtures";
import { withLead } from "../beast-fixtures";
import reviewedSkillEffects from "../fixtures/beast-skill-effects.json" with { type: "json" };
import { expect, test, type Locator, type Page } from "@playwright/test";
import { beastStats, type BeastId } from "../../src/data/beasts";
import { partnerIds } from "../../src/data/love-partners";
import { createSave, type Save } from "../../src/game/saves";

const slot = "virtual-life-web:v3:slot:0";
const base = experiencedCity(
  createSave({
    name: "小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
);
const city: Save = {
  ...base,
  cash: 70000,
  stats: { ...base.stats, fitness: 1200, intellect: 900 },
  chenxi: { ...base.chenxi, introSeen: true },
};

const beast = (level: number, xp = 0, species: BeastId = "shuoxin") => ({
  id: "b1",
  species,
  level,
  xp,
});
const withBeast = (active: Save["chenxi"]["beast"]): Save =>
  withLead(city, active);

const dialog = (page: Page, name: string) =>
  page.getByRole("dialog", { name, exact: true });
const button = (container: Page | Locator, name: string) =>
  container.getByRole("button", { name, exact: true });
const evolution = (page: Page) => dialog(page, "靈獸進化");
const roll = (page: Page) => page.locator("#roll");
const battleResult = (page: Page) => page.locator(".battle-result");

async function resume(page: Page) {
  await button(page, "繼續遊戲").click();
  await page.locator("#use-0").click();
  await expect(roll(page)).toBeEnabled();
}
async function seed(
  page: Page,
  save: Save,
  reducedMotion: "reduce" | "no-preference" = "reduce",
) {
  await page.emulateMedia({ reducedMotion });
  await page.addInitScript(
    ({ key, value }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(value));
      Math.random = () => 0;
    },
    { key: slot, value: save },
  );
  await page.goto("/?debug=chenxi");
  await resume(page);
}
const saved = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!) as Save, slot);
async function menu(page: Page, label: string) {
  const entry = button(page, label);
  if (!(await entry.isVisible()))
    await page.locator("[aria-controls=hud-menu]:visible").first().click();
  if (label === "平常戰")
    await page.evaluate(() => {
      const random = Math.random;
      const encounterRolls = [0.5];
      Math.random = () => encounterRolls.shift() ?? random();
    });
  await entry.click();
}
async function openBeastCardFixture(page: Page, save: Save) {
  await page.evaluate(async (fixture) => {
    const modulePath = "/src/chenxi-tiles/beast-menu.ts";
    const { showBeastMenu } = await import(modulePath);
    void showBeastMenu(document.querySelector("#app"), fixture);
  }, save);
}

async function openEvolutionFixture(page: Page, save: Save, levels = 1) {
  const growthModule = "/src/game/beast-growth.ts";
  const viewModule = "/src/beast-evolution.ts";
  await page.evaluate(
    async ({ fixture, growthModule, viewModule, levels }) => {
      const [{ levelUpBeast }, { showBeastGrowth }] = await Promise.all([
        import(growthModule),
        import(viewModule),
      ]);
      const growth = levelUpBeast(fixture.chenxi.beast, levels);
      void showBeastGrowth(
        document.querySelector("#app"),
        fixture,
        growth,
        "debug",
      );
    },
    { fixture: save, growthModule, viewModule, levels },
  );
}

async function grantLifeEventLevel(page: Page) {
  await page.evaluate(() => {
    const random = [0.9, 0.27, 0, 0];
    Math.random = () => random.shift() ?? 0;
    const debug = window as unknown as {
      __chenxiJump(id: number): Promise<void>;
    };
    void debug.__chenxiJump(3);
  });
  await expect(page.locator(".event-dialog[open]")).toContainText(
    "靈氣滿溢的午後",
  );
}

async function freeze(page: Page) {
  const time = Date.UTC(2030, 0, 1);
  await page.clock.install({ time: time - 1000 });
  await page.clock.pauseAt(time);
}
async function buttonBounds(page: Page, target: Locator) {
  await expect(target).toBeInViewport({ ratio: 1 });
  const box = (await target.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(
    await target.evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return el.contains(
        document.elementFromPoint(x + width / 2, y + height / 2),
      );
    }),
  ).toBe(true);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
}
const opacity = (locator: Locator) =>
  locator.evaluate((node) => Number(getComputedStyle(node).opacity));

async function audioLog(page: Page) {
  const effects: string[] = [];
  await page.exposeFunction("recordBeastAudio", (name: string) =>
    effects.push(name),
  );
  await page.addInitScript(() => {
    const encoded = new WeakMap<ArrayBuffer, string>();
    const decoded = new WeakMap<AudioBuffer, string>();
    const arrayBuffer = Response.prototype.arrayBuffer;
    const decode = AudioContext.prototype.decodeAudioData;
    const start = AudioBufferSourceNode.prototype.start;
    Response.prototype.arrayBuffer = async function () {
      const data = await arrayBuffer.call(this);
      const name = this.url.split("/").at(-1);
      if (name?.startsWith("sfx_beast_")) encoded.set(data, name);
      return data;
    };
    AudioContext.prototype.decodeAudioData = async function (...args) {
      const name = encoded.get(args[0]);
      const buffer = await decode.apply(this, args);
      if (name) decoded.set(buffer, name);
      return buffer;
    };
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      const name = this.buffer && decoded.get(this.buffer);
      if (
        name &&
        "recordBeastAudio" in window &&
        typeof window.recordBeastAudio === "function"
      )
        window.recordBeastAudio(name);
    };
  });
  return effects;
}

async function capture(page: Page, name: string) {
  const dir = process.env.BEAST_GROWTH_SCREENSHOTS;
  if (!dir) return;
  const { width, height } = page.viewportSize()!;
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.allSettled(
      Array.from(
        document.querySelectorAll<HTMLImageElement>("dialog[open] img"),
        (image) => image.decode(),
      ),
    );
  });
  await page.screenshot({
    path: `${dir}/${name}-${width}x${height}.jpg`,
    type: "jpeg",
    quality: 91,
  });
}

async function forms(
  page: Page,
  oldName: string,
  newName: string,
  prefix: string,
) {
  const evo = evolution(page);
  const from = evo.locator(".evo-old");
  const to = evo.locator(".evo-new");
  const frames = evo.locator(".evo-burst");
  await expect(evo).toHaveAttribute("data-mode", "full");
  await expect(from).toHaveAttribute("data-sprite", oldName);
  await expect(from).toBeVisible();
  const before = (await from.boundingBox())!.height;
  await expect(button(evo, "略過")).toBeFocused();
  await buttonBounds(page, button(evo, "略過"));
  await page.clock.runFor(512);
  expect(await opacity(evo.locator(".evo-ring"))).toBeGreaterThan(0.5);
  await page.clock.runFor(38);
  await capture(page, `${prefix}-055-charge`);
  await page.clock.runFor(700);
  expect(await opacity(from.locator(".evo-white"))).toBeGreaterThanOrEqual(0.9);
  await capture(page, `${prefix}-125-silhouette`);
  // A swap at 1.350 s is rendered on the next animation frame.
  await page.clock.runFor(115);
  await expect(from).toBeHidden();
  await expect(to).toHaveAttribute("data-sprite", newName);
  await expect(to).toBeVisible();
  expect((await to.boundingBox())!.height).toBeGreaterThan(before);
  await expect(frames).toBeVisible();
  await page.clock.runFor(155);
  await capture(page, `${prefix}-152-burst`);
  await page.clock.runFor(496);
  expect(await opacity(evo.locator(".evo-overlay"))).toBe(0);
  await expect(frames).toBeHidden();
  await page.clock.runFor(800);
  await expect(evo.getByRole("region", { name: "進化結果" })).toBeVisible();
  expect(await opacity(evo.locator(".evo-result"))).toBeGreaterThan(0.5);
  await page.clock.runFor(84);
  await capture(page, `${prefix}-290-result`);
  await page.clock.runFor(170);
  await buttonBounds(page, button(evo, "確定"));
}

async function checkResultLayout(page: Page, portrait: boolean) {
  const evo = evolution(page);
  const result = evo.getByRole("region", { name: "進化結果" });
  const confirm = button(evo, "確定");
  await buttonBounds(page, confirm);
  await expect
    .poll(() =>
      result.evaluate((panel) => {
        const grid = panel.querySelector("dl")!;
        const style = getComputedStyle(grid);
        const stats = Array.from(
          grid.querySelectorAll(":scope > div:not(.evo-skill)"),
        );
        const minFont = (selector: string) =>
          Math.min(
            ...stats.map((item) =>
              parseFloat(
                getComputedStyle(item.querySelector(selector)!).fontSize,
              ),
            ),
          );
        const panelBounds = panel.getBoundingClientRect();
        const summary = panel.parentElement!;
        const title = summary
          .querySelector(".evo-announcement")!
          .getBoundingClientRect();
        const button = summary
          .querySelector("[data-evo-confirm]")!
          .getBoundingClientRect();
        return {
          columns: style.gridTemplateColumns.split(" ").length,
          gap: Math.min(parseFloat(style.rowGap), parseFloat(style.columnGap)),
          statSize: minFont("dd"),
          labelSize: minFont("dt"),
          fits:
            panel.scrollWidth <= panel.clientWidth &&
            stats.every((item) => {
              const value = item.querySelector("dd")!;
              return value.scrollWidth <= value.clientWidth;
            }),
          separated:
            title.bottom < panelBounds.top && panelBounds.bottom < button.top,
        };
      }),
    )
    .toMatchObject({
      columns: portrait ? 2 : 4,
      gap: 12,
      statSize: 20,
      labelSize: 16,
      fits: true,
      separated: true,
    });
  for (const item of await result.locator(".evo-skill > *").all())
    await expect(item).toHaveCSS("font-size", "17.6px");
}

async function checkLevelUpLayout(page: Page, size: number) {
  const level = dialog(page, "靈獸升級");
  const sparkle = level.locator(".beast-levelup-sparkle");
  const confirm = button(level, "確定");
  if (size) {
    await expect(sparkle).toHaveCSS("width", `${size}px`);
    await expect(sparkle).toHaveCSS("height", `${size}px`);
  } else await expect(sparkle).toBeHidden();
  await expect(sparkle).toHaveCSS("background-size", "300% 200%");
  await expect(level).toBeInViewport({ ratio: 1 });
  await buttonBounds(page, confirm);
  await expect
    .poll(() =>
      level.evaluate((modal) => {
        const frame = modal.getBoundingClientRect();
        const art = modal
          .querySelector(".beast-levelup-sparkle")!
          .getBoundingClientRect();
        const style = getComputedStyle(modal);
        const inset =
          parseFloat(style.paddingTop) + parseFloat(style.borderTopWidth);
        const copy = modal
          .querySelector(".beast-levelup-copy")!
          .getBoundingClientRect();
        const button = modal.querySelector("button")!.getBoundingClientRect();
        const center = (rect: DOMRect) => rect.x + rect.width / 2;
        return (
          [copy, button].every(
            (item) => Math.abs(center(item) - center(frame)) < 1,
          ) &&
          (art.width === 0 || Math.abs(center(art) - center(frame)) < 1) &&
          Math.abs(copy.top - frame.top - inset) < 2 &&
          copy.bottom < button.top
        );
      }),
    )
    .toBe(true);
  return sparkle;
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test.describe(`靈獸成長 ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });
    test.describe.configure({ timeout: 60_000 });

    test("戰鬥結算先存檔，確認後播第一次進化，重載不補播", async ({ page }) => {
      const effects = await audioLog(page);
      const requests: string[] = [];
      page.on("request", (request) => requests.push(request.url()));
      // Lv9 除錯按鈕歸零是獨立的操作。結算測試從已累積 179 經驗的 Lv9 開始。
      await seed(page, withBeast(beast(9, 179)));
      expect(
        requests.filter((url) => /\/art\/fx\/evolution\/.*\.png/.test(url)),
      ).toEqual([]);
      await menu(page, "平常戰");
      await button(page, "自動戰鬥").click();
      await expect(battleResult(page)).toContainText("戰鬥勝利");
      await expect(battleResult(page)).toContainText("靈獸升級");
      await expect(battleResult(page)).toContainText("炎弧 升到 Lv10");
      await expect
        .poll(async () => (await saved(page)).chenxi.beast?.level)
        .toBe(10);
      expect(effects).toEqual([]);
      await capture(page, "battle-settlement");
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await freeze(page);
      await button(battleResult(page), "確定").evaluate(
        (target: HTMLButtonElement) => target.click(),
      );
      await forms(page, "爍芯", "炎弧", "fire-first");
      const stats = beastStats("shuoxin", 10);
      await expect(evolution(page).locator(".evo-result dd")).toHaveText([
        `50 → ${stats.hp} ▲`,
        `25 → ${stats.attack} ▲`,
        `13 → ${stats.defense}`,
        `22 → ${stats.speed} ▲`,
        "1.3× → 1.5×",
      ]);
      await expect.poll(() => effects).toEqual(["sfx_beast_evolve.mp3"]);
      await page.keyboard.press("Enter");
      await expect(evolution(page)).toHaveCount(0);
      await page.clock.resume();
      await page.reload();
      await resume(page);
      await expect(evolution(page)).toHaveCount(0);
      await menu(page, "靈獸");
      await expect(dialog(page, "靈獸")).toContainText("第 2 段・炎弧");
    });

    test("停在起點領完股利與配偶加成後播第二次進化", async ({ page }) => {
      const effects = await audioLog(page);
      const start = withBeast(beast(7));
      await seed(
        page,
        {
          ...start,
          boardTile: 46,
          previousTile: 45,
          spouse: partnerIds[0],
          chenxi: { ...start.chenxi, job: "創業家" },
        },
        "no-preference",
      );
      await menu(page, "主力靈獸 Lv19");
      await expect
        .poll(async () => (await saved(page)).chenxi.beast)
        .toEqual(beast(19));
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await roll(page).click();
      const dividend = page.locator(".board-dialog[open]");
      await expect(dividend).toContainText("領取股利");
      await expect
        .poll(async () => (await saved(page)).chenxi.beast?.level)
        .toBe(20);
      await expect(evolution(page)).toHaveCount(0);
      await button(dividend, "確定").click();
      await expect(dividend).toContainText("經過起點・配偶給予四維各");
      await expect(evolution(page)).toHaveCount(0);
      await freeze(page);
      await button(dividend, "確定").evaluate((target: HTMLButtonElement) =>
        target.click(),
      );
      await forms(page, "炎弧", "赫輪", "fire-second");
      await expect(roll(page)).toBeDisabled();
      await expect.poll(() => effects).toEqual(["sfx_beast_evolve.mp3"]);
      await page.keyboard.press("Space");
      await expect(evolution(page)).toHaveCount(0);
      await page.clock.resume();
    });

    test("人生無常升級即時存檔，Esc 略過，減少動態照樣播音效", async ({
      page,
    }) => {
      const effects = await audioLog(page);
      await seed(page, withBeast(beast(9, 18, "mingzhu")));
      await grantLifeEventLevel(page);
      const prompt = page.locator(".event-dialog[open]");
      await expect
        .poll(async () => (await saved(page)).chenxi.beast)
        .toMatchObject({ level: 10, xp: 18 });
      await expect(evolution(page)).toHaveCount(0);
      await freeze(page);
      await button(prompt, "確定").evaluate((target: HTMLButtonElement) =>
        target.click(),
      );
      const evo = evolution(page);
      await expect(evo).toHaveAttribute("data-mode", "fade");
      await expect(evo).toHaveAttribute("data-variant", "water");
      await expect(
        evo.locator(".evo-wave, .evo-overlay, .evo-ring"),
      ).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(evo.getByRole("region", { name: "進化結果" })).toBeVisible();
      await expect(evo).toContainText("溟珠 進化成 澄幕！");
      await expect.poll(() => effects).toEqual(["sfx_beast_evolve.mp3"]);
      await page.keyboard.press("Enter");
      await expect(evo).toHaveCount(0);
    });

    test("特效載入超過 1.5 秒時用交叉淡入", async ({ page }) => {
      await seed(page, withBeast(beast(4, 15)), "no-preference");
      await menu(page, "主力靈獸 Lv9");
      await expect
        .poll(async () => (await saved(page)).chenxi.beast)
        .toEqual(beast(9));
      let requested = false;
      let releaseRequest!: () => void;
      const hold = new Promise<void>((resolve) => {
        releaseRequest = resolve;
      });
      await page.route(/\/evo_ring_fire\.png(?:[?]|$)/, async (route) => {
        requested = true;
        await hold;
        await route.continue();
      });
      await page.locator("[aria-controls=hud-menu]:visible").first().click();
      await freeze(page);
      try {
        await button(page, "主力靈獸 ＋1 級").evaluate(
          (target: HTMLButtonElement) => target.click(),
        );
        await expect.poll(() => requested).toBe(true);
        await expect
          .poll(async () => (await saved(page)).chenxi.beast?.level)
          .toBe(10);
        await page.clock.runFor(1499);
        await expect(evolution(page)).toHaveCount(0);
        await page.clock.runFor(1);
        await expect(evolution(page)).toHaveAttribute("data-mode", "fade");
        await page.clock.runFor(420);
        await expect(evolution(page)).toContainText("爍芯 進化成 炎弧！");
        await buttonBounds(page, button(evolution(page), "確定"));
        await page.keyboard.press("Space");
        await expect(evolution(page)).toHaveCount(0);
        await expect(roll(page)).toBeEnabled();
      } finally {
        releaseRequest();
      }
    });

    test("一般經過起點保留經驗，靈獸頁支援空狀態、三段與滿級", async ({
      page,
    }) => {
      const effects = await audioLog(page);
      await seed(page, {
        ...withBeast(beast(8, 13)),
        boardTile: 47,
        previousTile: 46,
      });
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await roll(page).click();
      const level = dialog(page, "靈獸升級");
      await expect(level).toContainText("爍芯 升到 Lv9");
      const sparkle = level.locator(".beast-levelup-sparkle");
      await expect(sparkle).toHaveCSS(
        "background-image",
        /levelup_sparkle_sheet_fire/,
      );
      if (process.env.BEAST_GROWTH_SCREENSHOTS)
        await sparkle.evaluate((el) => {
          const [animation] = el.getAnimations();
          animation.pause();
          animation.currentTime = 175;
        });
      await expect
        .poll(async () => (await saved(page)).chenxi.beast)
        .toEqual(beast(9, 13));
      await expect.poll(() => effects).toEqual(["sfx_beast_levelup.mp3"]);
      await capture(page, "pass-start");
      await buttonBounds(page, button(level, "確定"));
      await button(level, "確定").click();
      await button(
        page.getByRole("dialog", { name: /升職|降職|職級維持|績優/ }),
        "確定",
      ).click();
      await button(page.locator(".board-dialog[open]"), "放棄").click();
      await expect(roll(page)).toBeEnabled();
      const status = dialog(page, "靈獸");
      await menu(page, "靈獸");
      await expect(status).toContainText("Lv9");
      await expect(status).toContainText("經驗 13／180");
      await button(status, "關閉").click();
      const rows = [
        {
          level: 1,
          name: "爍芯",
          stage: 1,
          preview: "Lv10 進化成 炎弧",
          xp: "經驗 5／20",
          scene: "card-first",
        },
        {
          level: 10,
          name: "炎弧",
          stage: 2,
          preview: "Lv20 進化成 赫輪",
          xp: "經驗 5／200",
          scene: "card-second",
        },
        {
          level: 20,
          name: "赫輪",
          stage: 3,
          preview: "已進化到最終型態",
          xp: "經驗 5／400",
          scene: "card-third",
        },
        {
          level: 30,
          name: "赫輪",
          stage: 3,
          preview: "已進化到最終型態",
          xp: "已滿級",
          scene: "card-max",
        },
      ];
      for (const row of rows) {
        const next = withBeast(beast(row.level, row.level === 30 ? 0 : 5));
        next.chenxi.economy = {
          ...city.chenxi.economy,
          gear: {
            ...city.chenxi.economy.gear,
            beastOwned: { "claw-1": 1 },
            beastEquipped: { b1: "claw-1" },
          },
        };
        await openBeastCardFixture(page, next);
        await expect(status).toContainText(`第 ${row.stage} 段・${row.name}`);
        await expect(status).toContainText(`Lv${row.level}`);
        await expect(status).toContainText(row.xp);
        await expect(status).toContainText(row.preview);
        await expect(status).toContainText("芯光一擊");
        await expect(status).toContainText("赫閃");
        await expect(status).toContainText("爪套");
        await expect(status.locator(".beast-strong")).toHaveCount(2);
        await expect(status.getByRole("progressbar")).toHaveCount(
          row.level < 30 ? 1 : 0,
        );
        await buttonBounds(page, button(status, "關閉"));
        await capture(page, row.scene);
        await page.keyboard.press("Escape");
        await expect(status).toHaveCount(0);
      }
      await openBeastCardFixture(page, withBeast(null));
      await expect(status).toContainText("還沒有靈獸");
    });

    test("水、木、雷、土各自套用核准的屬性素材", async ({ page }) => {
      await seed(page, withBeast(beast(9, 0, "mingzhu")), "no-preference");
      await freeze(page);
      for (const [species, variant, name] of [
        ["mingzhu", "water", "澄幕"],
        ["qinglv", "wood", "翠脈"],
        ["shanleng", "thunder", "雷環"],
        ["zhiyuan", "earth", "壘晶"],
      ] as const) {
        await openEvolutionFixture(page, withBeast(beast(9, 0, species)));
        const evo = evolution(page);
        await expect(evo).toHaveAttribute("data-variant", variant);
        await expect(evo.locator(".evo-ring")).toHaveAttribute(
          "src",
          new RegExp(`evo_ring_${variant}\\.png`),
        );
        await button(evo, "略過").click();
        await expect(evo.locator(".evo-new")).toHaveAttribute(
          "data-sprite",
          name,
        );
        await expect(evo.locator(".evo-result")).toBeVisible();
        expect(await opacity(evo.locator(".evo-backdrop"))).toBe(1);
        await capture(page, `${variant}-result`);
        await button(evo, "確定").click();
      }
    });

    test("追加驗收：追加效果逐字顯示、依階段解除灰字", async ({ page }) => {
      await seed(page, withBeast(beast(5)));
      const status = dialog(page, "靈獸");
      const stages = [
        [5, 2, "first"],
        [12, 1, "second"],
        [25, 0, "third"],
      ] as const;
      for (const [level, locked, stage] of stages) {
        for (const species of ["shuoxin", "shanleng", "zhiyuan"] as const) {
          if (level === 5 && species === "shuoxin") await menu(page, "靈獸");
          else
            await openBeastCardFixture(
              page,
              withBeast(beast(level, 0, species)),
            );
          const moves = status.locator(".beast-card-moves > ul > li");
          await expect(moves.first().locator(".beast-card-effect")).toHaveCount(
            0,
          );
          const effects = moves.nth(1).locator(".beast-card-effects > li");
          await expect(effects).toHaveText(
            reviewedSkillEffects[species].map(
              (line, index) =>
                `Lv${index === 0 ? 10 : 20} 進化後：${line}（魔王戰才會生效）`,
            ),
          );
          await expect(
            status.locator(".beast-card-effect[data-locked]"),
          ).toHaveCount(locked);
          for (const [index, effect] of (await effects.all()).entries()) {
            const isLocked = index >= 2 - locked;
            if (isLocked)
              await expect(effect).toHaveAttribute("data-locked", "");
            else await expect(effect).not.toHaveAttribute("data-locked");
            await expect(effect).toHaveCSS(
              "color",
              isLocked ? "rgb(94, 101, 96)" : "rgb(38, 75, 59)",
            );
            const textSize = await effect.evaluate((node) =>
              parseFloat(getComputedStyle(node).fontSize),
            );
            expect(textSize).toBeGreaterThanOrEqual(13.6);
            await effect.scrollIntoViewIfNeeded();
            await expect(effect).toBeInViewport({ ratio: 1 });
            await expect
              .poll(() =>
                effect.evaluate((item) => {
                  const card = item.closest(".beast-card")!;
                  const region = item.closest(".beast-page-content")!;
                  const bounds = item.getBoundingClientRect();
                  const cardBounds = card.getBoundingClientRect();
                  const target = document.elementFromPoint(
                    bounds.x + bounds.width / 2,
                    bounds.y + bounds.height / 2,
                  );
                  return (
                    !!target &&
                    item.contains(target) &&
                    bounds.left >= cardBounds.left &&
                    bounds.right <= cardBounds.right &&
                    bounds.bottom <= cardBounds.bottom &&
                    region.scrollWidth <= region.clientWidth &&
                    document.documentElement.scrollWidth <= window.innerWidth
                  );
                }),
              )
              .toBe(true);
          }
          await buttonBounds(page, button(status, "關閉"));
          if (species === "shuoxin")
            await capture(page, `review-card-${stage}`);
          await button(status, "關閉").click();
          await expect(status).toHaveCount(0);
        }
      }
      if (viewport.width === 1280) {
        await page.setViewportSize({ width: 1440, height: 900 });
        await openBeastCardFixture(page, withBeast(beast(25, 0, "zhiyuan")));
        await expect(
          status.locator(".beast-card-effect").last(),
        ).toBeInViewport({ ratio: 1 });
        await buttonBounds(page, button(status, "關閉"));
      }
    });

    test("追加驗收：Esc 先略過、再關閉，進化數字與按鈕不重疊", async ({
      page,
    }) => {
      await seed(page, withBeast(beast(9)), "no-preference");
      await freeze(page);
      await menu(page, "主力靈獸 ＋1 級");
      const evo = evolution(page);
      await expect(evo).toHaveAttribute("data-phase", "charging");
      await expect(roll(page)).toBeDisabled();
      await page.keyboard.press("Escape");
      await expect(evo).toHaveAttribute("data-phase", "result");
      await checkResultLayout(page, viewport.width === 390);
      await capture(page, "review-evolution-result");
      if (viewport.width === 1280) {
        await page.setViewportSize({ width: 1440, height: 900 });
        await checkResultLayout(page, false);
      }
      await page.keyboard.press("Escape");
      await expect(evo).toHaveCount(0);
      await expect(roll(page)).toBeEnabled();

      await openEvolutionFixture(page, withBeast(beast(9)), 11);
      await expect(evo.locator(".evo-new")).toHaveAttribute(
        "data-sprite",
        "炎弧",
      );
      await page.clock.runFor(2880);
      await expect(button(evo, "確定")).toBeVisible();
      await expect(evo).toHaveAttribute("data-phase", "evolved");
      await page.keyboard.press("Escape");
      await expect(evo).toHaveCount(0);
      await expect
        .poll(async () => {
          await page.clock.runFor(100);
          return evo.locator('.evo-new[data-sprite="赫輪"]').count();
        })
        .toBe(1);
      await page.keyboard.press("Escape");
      await expect(evo).toHaveAttribute("data-phase", "result");
      await page.keyboard.press("Escape");
      await expect(evo).toHaveCount(0);
    });

    test("追加驗收：起點與人生無常升級的閃光放大置中，減少動態時保留提示", async ({
      page,
    }) => {
      const tile = 4;
      const start = withBeast(beast(6, 13));
      await seed(page, {
        ...start,
        boardTile: 47,
        previousTile: 46,
        chenxi: {
          ...start.chenxi,
          districts: { 4: { owner: "player", level: 1, invested: 20000 } },
          economy: {
            ...start.chenxi.economy,
            lots: {
              [tile]: {
                ...beast(7, 18, "mingzhu"),
                id: "b2",
                owner: "player",
                invested: 0,
              },
            },
          },
        },
      });
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await roll(page).click();
      const level = dialog(page, "靈獸升級");
      const size = viewport.width === 390 ? 160 : 180;
      await expect(level).toContainText("爍芯 升到 Lv7");
      const sparkle = await checkLevelUpLayout(page, size);
      await expect(sparkle).toHaveCSS(
        "background-image",
        /levelup_sparkle_sheet_fire/,
      );
      if (process.env.BEAST_GROWTH_SCREENSHOTS)
        await sparkle.evaluate((el) => {
          const [animation] = el.getAnimations();
          animation.pause();
          animation.currentTime = 175;
        });
      await expect
        .poll(async () => (await saved(page)).chenxi.beast)
        .toEqual(beast(7, 13));
      await sparkle.evaluate((element) => {
        const animation = element.getAnimations()[0];
        if (animation) animation.finish();
      });
      await checkLevelUpLayout(page, size);
      await capture(page, "review-pass-start");
      await button(level, "確定").click();
      await expect(dialog(page, "靈獸升級")).toContainText("溟珠 升到 Lv8");
      await button(dialog(page, "靈獸升級"), "確定").click();
      await button(
        page.getByRole("dialog", { name: /升職|降職|職級維持|績優/ }),
        "確定",
      ).click();
      await button(page.locator(".board-dialog[open]"), "放棄").click();
      await expect(roll(page)).toBeEnabled();

      async function advanceLifeEvent() {
        await grantLifeEventLevel(page);
        await button(page.locator(".event-dialog[open]"), "確定").click();
        await dismissQuestBoard(page);
      }
      await advanceLifeEvent();
      await expect(level).toContainText("爍芯 升到 Lv8");
      await checkLevelUpLayout(page, size);
      await expect(sparkle).toHaveCSS(
        "background-image",
        /levelup_sparkle_sheet_fire/,
      );
      await expect
        .poll(async () => (await saved(page)).chenxi.beast)
        .toMatchObject({ level: 8, xp: 13 });
      await button(level, "確定").click();
      await dismissQuestBoard(page);
      await expect(roll(page)).toBeEnabled();

      await page.emulateMedia({ reducedMotion: "reduce" });
      await advanceLifeEvent();
      await checkLevelUpLayout(page, 0);
      await expect(level).toContainText("爍芯 升到 Lv9");
      await expect(sparkle).toBeHidden();
      await expect(sparkle).toHaveCSS("background-image", "none");
      await buttonBounds(page, button(level, "確定"));
    });
  });
}
