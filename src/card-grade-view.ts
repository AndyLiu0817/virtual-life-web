import type { CardGrade } from "./data/card-grades";

export const gradeBadge = (grade: CardGrade) =>
  `<span class="map-card-grade" data-grade="${grade}" aria-label="等級 ${grade}">${grade}</span>`;

export const headingSize = (name: string, grade: CardGrade) =>
  `style="--n:${[...name].length};--g:${grade.length}"`;
