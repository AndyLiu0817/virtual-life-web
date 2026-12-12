import { cardArt, elementIcon } from "./battle-card-art";
import { battleCards, type CardId } from "./data/battle-cards";
import type { Element } from "./data/beasts";
import "./battle-card-face.css";

export const cardRim: Record<Element, string> = {
  火: "#a84e30",
  水: "#286ca0",
  木: "#286e3a",
  土: "#895a3b",
  雷: "#99711e",
  傳說: "#74528c",
};

// Card faces use short labels; the selected-card bubble keeps the full effect.
export const shortEffects: Record<CardId, string> = {
  power: "攻×2",
  berserk: "攻+50%",
  critical: "攻×1.5",
  firstaid: "回50%",
  allheal: "回30%",
  drain: "吸30%",
  initiative: "先出手",
  dodge: "躲一次",
  combo: "攻兩次",
  resonance: "靈獸合擊",
  seal: "封印一次",
  charge: "萬用屬性",
  scan: "敵防減半",
  wall: "防×2",
  escape: "撤退",
  swap: "魔王戰限定",
};

function artImage(src: string, className: string) {
  return src
    ? `<img class="${className}" src="${src}" alt="" aria-hidden="true" loading="eager" decoding="async">`
    : "";
}

function cardImages(id: CardId, element: Element) {
  return `${artImage(cardArt(id), "battle-card-art")}
    ${artImage(elementIcon(element), "battle-card-element")}`;
}

export function cardThumbnail(id: CardId) {
  const { element } = battleCards[id];
  return `<span class="battle-card-symbol battle-card-thumbnail" data-element="${element}" style="--card-rim:${cardRim[element]}" aria-hidden="true">${cardImages(id, element)}</span>`;
}

export function removeFailedCardImage(event: Event) {
  const image = event.target;
  if (
    image instanceof HTMLImageElement &&
    image.matches(".battle-card-art, .battle-card-element")
  )
    image.remove();
}

export function cardFace(
  id: CardId,
  borrowed = false,
  pressed = false,
  effect = shortEffects[id],
) {
  const { name, element } = battleCards[id];
  return `<span class="battle-card-heading"><i>${element}</i><strong>${name}</strong></span>
    <span class="battle-card-symbol" data-element="${element}" aria-hidden="true">
      ${cardImages(id, element)}
      <span class="battle-card-markers">
        ${borrowed ? '<span class="battle-card-loan">借</span>' : ""}
        ${pressed ? '<span class="battle-card-check"></span>' : ""}
      </span>
    </span>
    <b class="battle-card-effect">${effect}</b>`;
}
