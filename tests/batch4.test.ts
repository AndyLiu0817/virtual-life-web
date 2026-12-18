import { existsSync, readdirSync } from "node:fs";
import manifest from "../art/jobs/jobs-manifest.json";
import { afterEach, expect, test, vi } from "vitest";
import { houseArt } from "../src/chenxi-house-art";
import {
  isFloatJob,
  jobArt,
  jobFx,
  jobPawnBack,
  jobWalkFrames,
  preloadJobMotion,
} from "../src/chenxi-job-art";
import { createDetourPicker, detourLines } from "../src/data/chenxi-mainline";

afterEach(() => vi.unstubAllGlobals());

test("已購的兩個陣營各三個等級都有立體房子和空磚", () => {
  for (const owner of ["mine", "rival"] as const) {
    for (const [index, heightRatio] of [0.62, 0.76, 0.9].entries()) {
      const key = `${owner}-lv${index + 1}.webp`;
      const art = houseArt(owner, index + 1);
      expect(art).toMatchObject({
        house: expect.stringContaining(`/chenxi-houses/${key}`),
        ground: expect.stringContaining(`/chenxi-tiles/blank-${key}`),
        heightRatio,
      });
      const { x, y, frontY } = art!.footprint;
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(1);
      expect(y).toBeGreaterThan(0);
      expect(frontY).toBeGreaterThan(y);
      expect(frontY).toBeLessThanOrEqual(1);
    }
    expect(houseArt(owner, 0)).toBeUndefined();
  }
  expect(houseArt("none", 1)).toBeUndefined();
});

const guardHasWalkArt = (gender: "boy" | "girl") =>
  ["front", "back"].every((direction) =>
    Array.from({ length: 8 }, (_, i) =>
      existsSync(
        new URL(
          `../art/jobs/guard/walk/${gender}-${direction}-${i + 1}.webp`,
          import.meta.url,
        ),
      ),
    ).every(Boolean),
  );

test("男女廚師各有前後八格，保全有走路影格時使用影格、否則沿用站姿", () => {
  for (const gender of ["boy", "girl"] as const) {
    const frames = jobWalkFrames("廚師", gender)!;
    for (const direction of ["front", "back"] as const)
      expect(frames[direction]).toEqual(
        Array.from({ length: 8 }, (_, i) =>
          expect.stringContaining(
            `chef/walk/${gender}-${direction}-${i + 1}.webp`,
          ),
        ),
      );
    if (guardHasWalkArt(gender)) {
      const guard = jobWalkFrames("保全", gender)!;
      for (const direction of ["front", "back"] as const)
        expect(guard[direction]).toEqual(
          Array.from({ length: 8 }, (_, i) =>
            expect.stringContaining(
              `guard/walk/${gender}-${direction}-${i + 1}.webp`,
            ),
          ),
        );
    } else {
      expect(jobWalkFrames("保全", gender)).toBeUndefined();
    }
    expect(jobPawnBack("保全", gender)).toEqual({
      url: jobArt("保全", gender, "pawn").url,
      fallback: true,
    });
    expect(jobArt("廚師", gender, "portrait").url).toContain(
      `chef/${gender}-portrait.webp`,
    );
    expect(jobArt("缺少素材的職業", gender, "portrait").fallback).toBe(true);
  }
  expect(isFloatJob("廚師")).toBe(false);
  expect(jobFx("保全")).toEqual([]);
});

const floatingJobs = manifest.jobs.filter(
  ({ tier }) => tier === 4 || tier === 5,
);

test("所有第四、五階職業使用飄浮模式", () => {
  expect(floatingJobs.filter(({ tier }) => tier === 4)).toHaveLength(8);
  expect(floatingJobs.filter(({ tier }) => tier === 5)).toHaveLength(1);
  for (const { name, tier } of manifest.jobs)
    expect(isFloatJob(name)).toBe(tier === 4 || tier === 5);
});

test.each(floatingJobs)(
  "$name 的男女正背面與主題特效",
  ({ id, name, tier }) => {
    for (const gender of ["boy", "girl"] as const) {
      expect(jobArt(name, gender, "pawn")).toEqual({
        url: expect.stringContaining(`/jobs/${id}/${gender}-pawn.webp`),
        fallback: false,
      });
      expect(jobPawnBack(name, gender)).toEqual({
        url: expect.stringContaining(`/jobs/${id}/${gender}-pawn-back.webp`),
        fallback: false,
      });
      expect(jobWalkFrames(name, gender)).toBeUndefined();
    }
    const files = readdirSync(
      new URL(`../art/jobs/${id}/fx/`, import.meta.url),
    ).filter((file) => /^float-.+\.webp$/.test(file));
    expect(files).toHaveLength(tier === 4 ? 2 : 3);
    expect(jobFx(name)).toEqual(
      expect.arrayContaining(
        [...files, "glow-ring.webp"].map((file) => ({
          name: file.slice(0, -5),
          url: expect.stringContaining(`/jobs/${id}/fx/${file}`),
        })),
      ),
    );
    expect(jobFx(name)).toHaveLength(files.length + 1);
  },
);

test("走路影格解碼失敗整組退回", async () => {
  vi.stubGlobal(
    "Image",
    class {
      src = "";
      decode() {
        return this.src.includes("chef/walk/boy-back-8.webp")
          ? Promise.reject()
          : Promise.resolve();
      }
    },
  );
  expect(await preloadJobMotion("廚師", "boy")).toEqual({});
  expect(await preloadJobMotion("廚師", "girl")).toEqual({
    walk: jobWalkFrames("廚師", "girl"),
  });
});

test("拳頭格的十句旁白精確符合文字，固定亂數連抽 200 次不重複", () => {
  expect(detourLines).toEqual([
    "巷口好像有人在吵架，你決定繞路走。",
    "遠處傳來一陣怪叫，你假裝沒聽到，加快腳步。",
    "兩隻野貓正在對峙，氣氛緊張到你不敢呼吸，只好悄悄退開。",
    "公園裡有人在比腕力，圍觀的人太多，你擠不進去。",
    "路邊兩個小學生為了最後一包零食吵起來，你默默走開。",
    "空氣中有股奇怪的靈氣在流動，你覺得現在還不是時候。",
    "有人大喊「不服來戰！」，你低頭看看自己空空的手，決定改天。",
    "一陣強風捲起落葉，好像有什麼東西剛剛打完一架。",
    "街角的大叔在跟自動販賣機吵架，看起來是販賣機贏了。",
    "你聽到草叢裡沙沙作響，等了一下，什麼都沒有出來。",
  ]);
  let i = 0;
  const pick = createDetourPicker(() => (i++ % 10) / 10);
  const draws = Array.from({ length: 200 }, pick);
  expect(new Set(draws)).toEqual(new Set(detourLines));
  expect(draws.every((line, index) => line !== draws[index - 1])).toBe(true);
  const fixed = createDetourPicker(() => 0);
  expect(fixed()).toBe(detourLines[0]);
  expect(fixed()).toBe(detourLines[1]);
});
