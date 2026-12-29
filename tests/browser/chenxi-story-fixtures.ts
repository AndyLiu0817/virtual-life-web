import { expect, type Page } from "@playwright/test";
import { clues } from "../../src/data/chenxi-story-script";
import { expandScript, scriptVars } from "../../src/game/chenxi-story";
import { experiencedCity } from "./tutorial-fixtures";
import { createSave, type Save } from "../../src/game/saves";

export const slot = "virtual-life-web:v3:slot:0";
const city = experiencedCity({
  ...createSave({
    name: "林小晴",
    gender: "girl",
    birthday: { month: 5, day: 13 },
    bloodType: "A",
  }),
  stage: "graduated",
  education: "university",
  ending: "universityGraduate",
  cash: 100000,
  stats: { fitness: 950, morality: 10, intellect: 500, charm: 10 },
});
export const ready: Save = {
  ...city,
  turn: 14,
  chenxi: {
    ...city.chenxi,
    introSeen: true,
    beast: { id: "b1", species: "shuoxin", level: 30, xp: 0 },
    story: {
      ...city.chenxi.story,
      shadowIntroSeen: true,
      awakened: true,
      gangChoice: "refuse",
    },
  },
};
export const script = (page: Page) => page.locator(".chenxi-script[open]");
export async function skip(page: Page) {
  await script(page).getByRole("button", { name: "跳過", exact: true }).click();
  const { dismissQuestBoard } = await import("./polish-fixtures");
  await dismissQuestBoard(page);
}

export async function load(page: Page, save: Save) {
  if (page.url() === "about:blank") {
    await page.addInitScript(
      ({ slot, save }) => {
        if (!localStorage.getItem(slot))
          localStorage.setItem(slot, JSON.stringify(save));
        Math.random = () => 0;
      },
      { slot, save },
    );
    await page.goto("/?debug=chenxi");
  } else {
    await page.evaluate(
      ({ slot, save }) => localStorage.setItem(slot, JSON.stringify(save)),
      { slot, save },
    );
    await page.reload();
  }
  await page.getByRole("button", { name: "繼續遊戲", exact: true }).click();
  await page.locator("#use-0").click();
  await expect(page.locator("#roll")).toBeEnabled();
}

export async function jump(page: Page, tile: number) {
  const { dismissQuestBoard } = await import("./polish-fixtures");
  await dismissQuestBoard(page);
  await expect(page.locator("#roll")).toBeEnabled();
  await page.evaluate((tile) => {
    const debug = window as unknown as {
      __chenxiJump(tile: number): Promise<void>;
    };
    void debug.__chenxiJump(tile);
  }, tile);
}

export async function openFatherLetter(page: Page, save: Save, from = 0) {
  const lines = expandScript(clues[0], scriptVars(save));
  const firstLetterLine = lines.findIndex(({ who }) => who === "信");
  const next = script(page).locator(".chenxi-script-next");
  await next.evaluate(
    (button: HTMLButtonElement, count) => {
      for (let index = 0; index < count; index++) button.click();
    },
    firstLetterLine - from - 1,
  );
  await expect(script(page).locator(".chenxi-script-text")).toHaveText(
    lines[firstLetterLine - 1].text,
  );
  await next.click();
  return script(page).getByRole("group", { name: "信件", exact: true });
}
