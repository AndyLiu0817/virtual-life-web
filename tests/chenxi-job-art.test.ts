import { readFileSync, readdirSync } from "node:fs";
import { expect, test, vi } from "vitest";
import manifest from "../art/jobs/jobs-manifest.json";
import {
  jobArt,
  jobArtId,
  jobFx,
  jobWalkFrames,
  preloadJobArt,
} from "../src/chenxi-job-art";
import { fallbackJob, freshman, jobNames, jobs } from "../src/data/chenxi-jobs";

test("42 個有專屬素材的職業的中文名、素材資料夾、階級與 manifest 一一對應", () => {
  const names = jobNames.filter((name) => name !== freshman);
  expect(names).toHaveLength(42);
  const ids = names.map(jobArtId);
  const folder = new URL("../art/jobs/", import.meta.url);
  expect(new Set(ids).size).toBe(42);
  expect(ids.sort()).toEqual(
    readdirSync(folder, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map(({ name }) => name)
      .sort(),
  );
  expect(
    [...manifest.jobs].sort((a, b) => a.name.localeCompare(b.name)),
  ).toEqual(
    jobs
      .filter(({ name }) => name !== freshman)
      .map(({ name, tier }) => ({ id: jobArtId(name), name, tier }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  );
  expect(jobArtId("會計")).toBe("accountant");
  expect(jobArtId("會計師")).toBe("cpa");
  expect(jobArtId("靈尊")).toBe("lingzun");
});

test("打工族有專屬圖像和步行影格，沒有漂浮特效", () => {
  expect(jobArtId(fallbackJob)).toBe("parttime");
  for (const gender of ["boy", "girl"] as const) {
    for (const kind of ["portrait", "stand", "pawn"] as const)
      expect(jobArt(fallbackJob, gender, kind)).toEqual({
        url: `/art/jobs/parttime/${gender}-${kind}.webp?no-inline`,
        fallback: false,
      });
    expect(jobArt(fallbackJob, gender, "pawn-back")).toEqual({
      ...jobArt(fallbackJob, gender, "pawn"),
      fallback: true,
    });
    const frames = jobWalkFrames(fallbackJob, gender)!;
    for (const direction of ["front", "back"] as const) {
      expect(frames[direction]).toEqual(
        Array.from(
          { length: 8 },
          (_, index) =>
            `/art/jobs/parttime/walk/${gender}-${direction}-${index + 1}.webp?no-inline`,
        ),
      );
    }
  }
  expect(jobFx(fallbackJob)).toEqual([]);
});

test("全部 252 個網址對應實體 WebP，備援使用原有大學美術", () => {
  for (const gender of ["boy", "girl"] as const) {
    for (const { id, name } of manifest.jobs) {
      for (const kind of ["portrait", "stand", "pawn"] as const) {
        const path = `/art/jobs/${id}/${gender}-${kind}.webp`;
        expect(jobArt(name, gender, kind)).toEqual({
          url: `${path}?no-inline`,
          fallback: false,
        });
        const file = readFileSync(new URL(`..${path}`, import.meta.url));
        expect(file.length).toBeGreaterThan(12);
        expect(file.toString("ascii", 0, 4)).toBe("RIFF");
        expect(file.toString("ascii", 8, 12)).toBe("WEBP");
      }
    }
    for (const name of [freshman, "不存在的職業"]) {
      expect(jobArtId(name)).toBeUndefined();
      for (const size of [128, 256] as const) {
        expect(jobArt(name, gender, "portrait", size)).toEqual({
          url: `/art/hud/avatar-${gender}-uni-${size}.webp`,
          fallback: true,
        });
      }
      for (const kind of ["stand", "pawn"] as const) {
        expect(jobArt(name, gender, kind)).toEqual({
          url: `/src/board-art/university/${gender}-stand.webp`,
          fallback: true,
        });
      }
    }
  }
});

test("專屬圖解碼失敗後回退大學版，同時預載只解碼一次", async () => {
  const decode = vi.fn().mockRejectedValue(new Error("image missing"));
  vi.stubGlobal(
    "Image",
    class {
      src = "";
      decode = decode;
    },
  );
  try {
    await Promise.all([
      preloadJobArt("會計師", "girl", "pawn"),
      preloadJobArt("會計師", "girl", "pawn"),
    ]);
    expect(decode).toHaveBeenCalledOnce();
    expect(jobArt("會計師", "girl", "pawn")).toEqual({
      url: "/src/board-art/university/girl-stand.webp",
      fallback: true,
    });
  } finally {
    vi.unstubAllGlobals();
  }
});
