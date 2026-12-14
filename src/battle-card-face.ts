import { gradeBadge, headingSize } from "./card-grade-view";
import { cardIds } from "./data/battle-cards";
import { cardArt, elementIcon } from "./battle-card-art";
import { battleCards, type CardId } from "./data/battle-cards";
import type { Element } from "./data/beasts";
import "./battle-card-face.css";
import "./map-card.css";

export const cardRim: Record<Element, string> = {
  火: "#a84e30",
  水: "#286ca0",
  木: "#286e3a",
  土: "#895a3b",
  雷: "#99711e",
  傳說: "#74528c",
};

// Card faces use short labels; the selected-card bubble keeps the full effect.
export const shortEffects = Object.fromEntries(
  cardIds.map((id) => [id, battleCards[id].short]),
) as Record<CardId, string>;

export function artImage(src: string, className: string) {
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
    image.matches(
      ".battle-card-art, .battle-card-element, .map-card-el, .map-card-back-art",
    )
  )
    image.remove();
}

export function cardFace(
  id: CardId,
  borrowed = false,
  pressed = false,
  effect = shortEffects[id],
) {
  const { name, element, grade } = battleCards[id];
  return `<span class="battle-card-heading" ${headingSize(name, grade)}><img class="map-card-el" src="${elementIcon(element)}" alt="${element}" loading="eager" decoding="async"><strong>${name}</strong>${gradeBadge(grade)}</span>
    <span class="battle-card-symbol" data-element="${element}" aria-hidden="true">
      ${artImage(cardArt(id), "battle-card-art")}
      <span class="battle-card-markers">
        ${borrowed ? '<span class="battle-card-loan">借</span>' : ""}
        ${pressed ? '<span class="battle-card-check"></span>' : ""}
      </span>
    </span>
    <b class="battle-card-effect">${effect}</b>`;
}
