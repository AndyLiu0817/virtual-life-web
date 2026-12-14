import { artImage } from "./battle-card-face";
import { gradeBadge, headingSize } from "./card-grade-view";
import { mapCards, type MapCardId } from "./data/map-cards";
import { mapCardArt, mapCardBackArt } from "./map-card-art";
import "./map-card.css";

export function mapCardLabel(id: MapCardId) {
  const { name, category, grade } = mapCards[id];
  return `${name}，${category}卡，等級 ${grade}`;
}

export function mapCardFace(id: MapCardId, large = false) {
  const { name, category, grade, short, description } = mapCards[id];
  return `<span class="battle-card-face map-card${large ? " map-card-large" : ""}" data-map-card-id="${id}" data-grade="${grade}" data-category="${category}" aria-label="${mapCardLabel(id)}">
    <span class="battle-card-heading" ${headingSize(name, grade)}><strong>${name}</strong>${gradeBadge(grade)}</span>
    <span class="battle-card-symbol" aria-hidden="true">${artImage(mapCardArt(id), "battle-card-art")}</span>
    <b class="battle-card-effect">${short}</b>
    ${large ? `<span class="map-card-desc">${description}</span>` : ""}
  </span>`;
}

export function mapCardThumbnail(id: MapCardId) {
  return `<span class="battle-card-symbol battle-card-thumbnail map-card" data-category="${mapCards[id].category}" aria-hidden="true">${artImage(mapCardArt(id), "battle-card-art")}</span>`;
}

export const mapCardBack = () =>
  `<span class="map-card map-card-back" aria-hidden="true">${artImage(mapCardBackArt, "map-card-back-art")}</span>`;
