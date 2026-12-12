import { expect, test } from "@playwright/test";

test("提供手機主畫面與瀏覽器分頁所需的圖示與設定", async ({
  page,
  request,
}) => {
  await page.goto("/");

  const favicon = page.locator('link[rel="icon"]');
  await expect(favicon).toHaveAttribute("href", /icons\/favicon-32\.png$/);
  await expect(favicon).toHaveAttribute("type", "image/png");
  await expect(favicon).toHaveAttribute("sizes", "32x32");

  const appleIcon = page.locator('link[rel="apple-touch-icon"]');
  await expect(appleIcon).toHaveAttribute(
    "href",
    /icons\/apple-touch-icon\.png$/,
  );
  await expect(appleIcon).toHaveAttribute("sizes", "180x180");

  await expect(
    page.locator('meta[name="apple-mobile-web-app-capable"]'),
  ).toHaveAttribute("content", "yes");
  await expect(
    page.locator('meta[name="apple-mobile-web-app-title"]'),
  ).toHaveAttribute("content", "未來人生");

  const themeColor = page.locator('meta[name="theme-color"]');
  await expect(themeColor).toHaveCount(1);
  await expect(themeColor).toHaveAttribute("content", "#153237");

  const manifestLink = page.locator('link[rel="manifest"]');
  await expect(manifestLink).toHaveAttribute("href", /manifest\.webmanifest$/);
  const manifestUrl = new URL(
    (await manifestLink.getAttribute("href"))!,
    page.url(),
  );
  const manifestResponse = await request.get(manifestUrl.href);
  expect(manifestResponse.status()).toBe(200);
  expect(JSON.parse(await manifestResponse.text())).toEqual({
    name: "未來人生・進行曲",
    short_name: "未來人生",
    start_url: "./",
    scope: "./",
    display: "standalone",
    background_color: "#153237",
    theme_color: "#153237",
    icons: [
      {
        src: "./icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "./icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  });

  const icons = [
    ["apple-touch-icon.png", 180],
    ["icon-192.png", 192],
    ["icon-512.png", 512],
    ["favicon-32.png", 32],
  ] as const;

  for (const [filename, size] of icons) {
    const url = new URL(`./icons/${filename}`, page.url());
    const response = await request.get(url.href);
    expect(response.status(), filename).toBe(200);
    expect(response.headers()["content-type"], filename).toMatch(/^image\/png/);

    const png = await response.body();
    expect(png.subarray(0, 8).toString("hex"), filename).toBe(
      "89504e470d0a1a0a",
    );
    expect(png.toString("ascii", 12, 16), filename).toBe("IHDR");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)], filename).toEqual([
      size,
      size,
    ]);
  }
});
