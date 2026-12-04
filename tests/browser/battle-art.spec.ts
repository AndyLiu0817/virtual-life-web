import { expect, test } from "@playwright/test";
import manifest from "../../docs/battle-art/manifest.json" with { type: "json" };

test("33 張定稿靈獸圖片由遊戲素材對照載入", async ({ page }) => {
  await page.goto("/");
  const sprites = await page.evaluate(
    async (names) => {
      const modulePath = "/src/battle-art.ts";
      const { beastSprite, spriteMarkup } = await import(modulePath);
      return Promise.all(
        names.map(async (name) => {
          const fixture = document.createElement("div");
          fixture.innerHTML = spriteMarkup(beastSprite(name), "opponent");
          const image = fixture.querySelector("img")!;
          await image.decode();
          return [image.alt, image.naturalWidth, image.naturalHeight];
        }),
      );
    },
    manifest.beasts.map(({ name }) => name),
  );
  expect(sprites).toEqual(
    manifest.beasts.map(({ name, pixelSize }) => [name, ...pixelSize]),
  );
});
