import { expect, type Locator, type Page } from "@playwright/test";
import type { BeastId } from "../../src/data/beasts";
import { experiencedCity } from "./tutorial-fixtures";
import { createSave, type Save } from "../../src/game/saves";
import { beastProfile, testBeast, withParty } from "../beast-fixtures";

export const slot = "virtual-life-web:v3:slot:0";
const roster = ["shuoxin", "mingzhu", "qinglv", "nixin", "yuanxin"] as const;
export function cityParty(levels = [5]) {
  const save = withParty(
    experiencedCity(createSave(beastProfile)),
    levels.map((level, index) =>
      testBeast(roster[index], level, 0, `b${index + 1}`),
    ),
  );
  save.cash = 100_000;
  save.stats.fitness = 1200;
  save.stats.intellect = 900;
  save.chenxi.introSeen = true;
  return save;
}

export const button = (container: Page | Locator, name: string) =>
  container.getByRole("button", { name, exact: true });
export const dialog = (page: Page, name: string) =>
  page.getByRole("dialog", { name, exact: true });
export const roll = (page: Page) => page.locator("#roll");
export const capture = (page: Page) => dialog(page, "收服靈獸");
export const result = (page: Page) => page.locator(".battle-result");
export const menu = (page: Page) => dialog(page, "靈獸");
export const saved = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!) as Save, slot);

type DebugWindow = Window & {
  __chenxiJump: (tile: number) => Promise<void>;
  __chenxiBeasts: {
    setWild: (spec: { species: BeastId; level: number } | null) => void;
    setCaptureRandom: (values: number[]) => void;
  };
  __chenxiMainline: { meet: () => Promise<void> };
};

export async function resume(page: Page) {
  await button(page, "繼續遊戲").click();
  await page.locator("#use-0").click();
  await expect(roll(page)).toBeEnabled();
}

export async function load(page: Page, save: unknown, debug = true) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(
    ({ key, value }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(value));
      Math.random = () => 0;
    },
    { key: slot, value: save },
  );
  await page.goto(debug ? "/?debug=chenxi" : "/", {
    waitUntil: "domcontentloaded",
  });
  await resume(page);
}

export async function openHud(page: Page, id: string) {
  const entry = page.locator(id);
  if (!(await entry.isVisible()))
    await page.locator("[aria-controls=hud-menu]:visible").first().click();
  await entry.click();
}

export async function fight(
  page: Page,
  species: BeastId | null,
  random = 0,
  level = 1,
) {
  await page.evaluate(
    ({ species, random, level }) => {
      const debug = window as unknown as DebugWindow;
      debug.__chenxiBeasts.setWild(species ? { species, level } : null);
      if (!species) {
        const previous = Math.random;
        const encounterRolls = [0.5];
        Math.random = () => encounterRolls.shift() ?? previous();
      }
      debug.__chenxiBeasts.setCaptureRandom([random]);
      void debug.__chenxiJump(8);
    },
    { species, level, random },
  );
  await expect(page.locator("#chenxi-beast")).toBeDisabled();
  await button(page, "自動戰鬥").click();
  await expect(result(page)).toContainText("勝利");
}

export async function meetShadow(page: Page) {
  await page.evaluate(() => {
    void (window as unknown as DebugWindow).__chenxiMainline.meet();
  });
}

export async function fits(page: Page, surface: Locator) {
  await expect(surface).toBeVisible();
  expect(
    await surface.evaluate((el) => ({
      dialog: el.scrollWidth <= el.clientWidth,
      root: document.documentElement.scrollWidth <= innerWidth,
      panel: Array.from(el.querySelectorAll("[role=tabpanel]")).every(
        (panel) => panel.scrollWidth <= panel.clientWidth,
      ),
    })),
  ).toEqual({ dialog: true, root: true, panel: true });
}

export async function screenshot(page: Page, name: string) {
  const folder = process.env.CHENXI_BEAST_PARTY_SCREENSHOTS;
  if (!folder) return;
  const { width, height } = page.viewportSize()!;
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(
        document.querySelectorAll<HTMLImageElement>("dialog[open] img"),
        (img) => img.decode().catch(() => {}),
      ),
    );
  });
  await page.screenshot({
    path: `${folder}/${name}-${width}x${height}.png`,
    animations: "disabled",
  });
}
