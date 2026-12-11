import { expect, type Locator } from "@playwright/test";

// Vite serves the URL module separately from the JPEG bytes.
export const clueCgRequests = (url: URL) =>
  /\/cg_father_clue[^/]+\.jpg$/.test(url.pathname) &&
  !url.searchParams.has("import");

export const scriptBackground = (dialog: Locator) =>
  dialog.locator(".chenxi-script-art img:not(.chenxi-script-backdrop)");

export async function expectFatherClueCg(
  dialog: Locator,
  scene: string,
  gender: "male" | "female",
) {
  const image = scriptBackground(dialog);
  const url = new RegExp(
    `/cg_father_${scene}_${gender}_1280(?:-[\\w-]+)?\\.jpg(?:\\?.*)?$`,
  );
  await expect(dialog).toHaveAttribute("data-scene", scene);
  await expect(dialog).toHaveAttribute("data-cg", "true");
  await expect(image).toHaveAttribute("src", url);
  await expect(dialog.locator(".chenxi-script-backdrop")).toHaveAttribute(
    "src",
    url,
  );
  await expect(dialog.locator(".chenxi-script-portrait:visible")).toHaveCount(
    0,
  );
  await expect
    .poll(() =>
      image.evaluate((img: HTMLImageElement) => [
        img.naturalWidth,
        img.naturalHeight,
      ]),
    )
    .toEqual([1280, 720]);
}
