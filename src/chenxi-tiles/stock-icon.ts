const icons = import.meta.glob<string>("./stock-icons/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});

export const stockIconUrl = (id: string): string | undefined =>
  icons[`./stock-icons/stock_${id}.webp`];

export function stockIcon(id: string) {
  const url = stockIconUrl(id);
  return url
    ? `<img class="chenxi-stock-icon" src="${url}" alt="" width="48" height="48" decoding="async">`
    : "";
}

export function removeFailedStockIcon(event: Event) {
  const icon = event.target;
  if (icon instanceof HTMLImageElement && icon.matches(".chenxi-stock-icon"))
    icon.remove();
}
