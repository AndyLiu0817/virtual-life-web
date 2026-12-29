import { describe, expect, test } from "vitest";
import manifest from "../art/jobs/jobs-manifest.json";
import { hidesStoryCast, storyPortrait } from "../src/chenxi-tiles/story-cast";
import { partners } from "../src/data/love-partners";
import {
  expandScript,
  scriptVars,
  type ScriptVars,
} from "../src/game/chenxi-story";
import { createSave } from "../src/game/saves";

function line(who: string, text = "", vars: ScriptVars = {}) {
  return expandScript(
    { id: "test", scene: "", lines: [{ who, text }] },
    vars,
  )[0];
}

const hero = line("主角");
const partner = line("{戀人}");
const narrator = line("旁白");

describe("晨曦市劇情立繪", () => {
  test("站位依角色決定，通用伴侶立繪也在左側", () => {
    expect(storyPortrait(hero, {}, undefined).side).toBe("right");
    for (const who of [
      "影",
      "追獵者",
      "阿公",
      "蔡伯",
      "老林",
      "阿源伯",
      "攤販",
      "黑幫手下甲",
      "黑幫手下乙",
      "{戀人}",
    ]) {
      const portrait = storyPortrait(line(who), {}, undefined);
      expect(portrait.side, who).toBe("left");
      expect(storyPortrait(narrator, {}, portrait)).toBe(portrait);
      expect(storyPortrait(hero, {}, portrait).side).toBe("right");
    }
  });

  test.each(manifest.jobs)("男女 $name 立繪", ({ name: job, id }) => {
    for (const [branch, gender] of [
      ["male", "boy"],
      ["female", "girl"],
    ] as const) {
      const { url } = storyPortrait(
        hero,
        { job, branches: [branch] },
        undefined,
      );
      expect(new URL(url, "http://localhost").pathname).toBe(
        `/art/jobs/${id}/${gender}-stand.webp`,
      );
    }
  });

  test("社會新鮮人、未知職業與舊存檔的預設圖", () => {
    for (const job of ["社會新鮮人", "未知職業", undefined]) {
      expect(
        storyPortrait(hero, { job, branches: ["male"] }, undefined).url,
      ).toMatch(/\/hero-boy\.webp$/);
      expect(
        storyPortrait(hero, { job, branches: ["female"] }, undefined).url,
      ).toMatch(/\/hero-girl\.webp$/);
      expect(storyPortrait(hero, { job }, undefined).url).toMatch(
        /\/hero-boy\.webp$/,
      );
    }
  });

  test.each(Object.keys(partners))("伴侶 %s 使用自己的立繪", (partnerId) => {
    expect(storyPortrait(partner, { partnerId }, undefined).url).toMatch(
      new RegExp(`/love-art/${partnerId}\\.webp$`),
    );
  });

  test("依原始台詞標記辨識伴侶，缺少有效 ID 時用異性通用圖", () => {
    expect(line("{戀人}", "", { partner: "影" })).toMatchObject({
      who: "影",
      partner: true,
    });
    expect(line("影", "", { partner: "影" })).not.toHaveProperty("partner");
    for (const partnerId of [undefined, "unknown", "hero-boy"]) {
      expect(
        storyPortrait(partner, { partnerId, branches: ["male"] }, undefined)
          .url,
      ).toMatch(/\/hero-girl\.webp$/);
      expect(
        storyPortrait(partner, { partnerId, branches: ["female"] }, undefined)
          .url,
      ).toMatch(/\/hero-boy\.webp$/);
    }
    expect(storyPortrait(partner, {}, undefined).url).toMatch(
      /\/hero-girl\.webp$/,
    );
  });

  test("存檔傳入職業與伴侶，配偶優先", () => {
    const save = createSave({
      name: "主角",
      gender: "boy",
      birthday: { month: 1, day: 1 },
      bloodType: "A",
    });
    save.chenxi.job = "靈尊";
    save.partner = "lin_xiaoqing";
    expect(scriptVars(save)).toMatchObject({
      job: "靈尊",
      partnerId: "lin_xiaoqing",
    });
    save.spouse = "su_yining";
    expect(scriptVars(save)).toMatchObject({
      job: "靈尊",
      partnerId: "su_yining",
    });
  });

  test("開場旁白放主角，其他無立繪說話者接續保留場上角色", () => {
    const shadow = storyPortrait(line("影"), {}, undefined);
    expect(shadow.url).toMatch(/\/shadow-calm\.webp$/);
    expect(storyPortrait(narrator, {}, undefined).url).toMatch(
      /\/hero-boy\.webp$/,
    );
    for (const who of ["旁白", "信", "父親"])
      expect(storyPortrait(line(who, "要聽話。"), {}, shadow)).toBe(shadow);
  });

  test("旁白提到阿公即換上大學篇阿公，其他說話者提到阿公仍保留", () => {
    const grandpa = line("旁白", "阿公拿出明信片。");
    const shadow = storyPortrait(line("影"), {}, undefined);
    for (const onStage of [undefined, shadow])
      expect(storyPortrait(grandpa, {}, onStage).url).toMatch(
        /\/art\/story\/grandpa_uni\.webp$/,
      );
    expect(storyPortrait(line("父親", "要聽阿公的話。"), {}, shadow)).toBe(
      shadow,
    );
  });

  test("全畫面 CG 和婚禮背景隱藏立繪", () => {
    expect(hidesStoryCast("任何場次", "true")).toBe(true);
    expect(hidesStoryCast("wedding", undefined)).toBe(true);
    expect(hidesStoryCast("clue1", undefined)).toBe(false);
    expect(hidesStoryCast("dream2", "false")).toBe(false);
  });
});
