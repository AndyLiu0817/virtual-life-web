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

test("41 個有專屬素材的職業的中文名、素材資料夾、階級與 manifest 一一對應", () => {
  const names = jobNames.filter(
    (name) => name !== freshman && name !== fallbackJob,
  );
  expect(names).toHaveLength(41);
  const ids = names.map(jobArtId);
  const folder = new URL("../art/jobs/", import.meta.url);
  expect(new Set(ids).size).toBe(41);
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
      .filter(({ name }) => name !== freshman && name !== fallbackJob)
      .map(({ name, tier }) => ({ id: jobArtId(name), name, tier }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  );
  expect(jobArtId("會計")).toBe("accountant");
  expect(jobArtId("會計師")).toBe("cpa");
  expect(jobArtId("靈尊")).toBe("lingzun");
});

test("打工族的圖像、步行影格和特效沿用門市", () => {
  expect(jobArtId(fallbackJob)).toBe("clerk");
  for (const gender of ["boy", "girl"] as const) {
    for (const kind of ["portrait", "stand", "pawn", "pawn-back"] as const)
      expect(jobArt(fallbackJob, gender, kind)).toEqual(
        jobArt("門市", gender, kind),
      );
    expect(jobWalkFrames(fallbackJob, gender)).toEqual(
      jobWalkFrames("門市", gender),
    );
  }
  expect(jobFx(fallbackJob)).toEqual(jobFx("門市"));
});

test("全部 246 個網址對應實體 WebP，備援使用原有大學美術", () => {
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
