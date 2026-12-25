import manifest from "../docs/battle-art/manifest.json";

const spriteUrls = import.meta.glob<string>("../art/beasts/*.png", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});

type Sprite = (typeof manifest.beasts)[number];
const sprites = new Map(manifest.beasts.map((sprite) => [sprite.name, sprite]));
export const beastSprite = (name: string) => sprites.get(name);
export const beastArtUrl = (sprite: Sprite) => spriteUrls[`../${sprite.file}`];

// The owl and these three variants face right in the approved art.
const rightFacing = new Set([
  "閃稜",
  "雷環",
  "霆冕",
  "電絡",
  "霆絡",
  "壘晶",
  "裂稜",
  "障幕",
]);
const frontFacing = new Set(["青芒", "岩幕", "垣芯", "鎮闕"]);

export function spriteSizing(sprite: Sprite) {
  const [left, , right] = sprite.alphaBBox;
  return `data-sprite="${sprite.name}" style="--sprite-scale:${sprite.heightScale};--sprite-aspect:${(right - left) / sprite.alphaHeight}"`;
}

export function spriteMarkup(
  sprite: Sprite,
  side: "ally" | "opponent",
  frames = "",
  source?: string,
) {
  const { name, pixelSize, alphaBBox, alphaHeight } = sprite;
  const [left, top, right] = alphaBBox;
  const [width, height] = pixelSize;
  const visibleWidth = right - left;
  const flipped =
    !frontFacing.has(name) && rightFacing.has(name) === (side === "ally");
  return `<span class="battle-sprite${flipped ? " battle-sprite-flipped" : ""}">
    <span class="battle-sprite-crop"><img src="${source ?? beastArtUrl(sprite)}" alt="${name}" style="width:${(100 * width) / visibleWidth}%;height:${(100 * height) / alphaHeight}%;left:${(-100 * left) / visibleWidth}%;top:${(-100 * top) / alphaHeight}%"></span>${frames}
  </span>`;
}
