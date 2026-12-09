const icons = import.meta.glob<string>("./gear-icons/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});

export const gearIconUrl = (type: string, level: number) =>
  icons[`./gear-icons/${type}-${level}.webp`];

export function itemIconUrl(id: string): string | undefined {
  return icons[`./gear-icons/${id}.webp`];
}

export function gearIcon(type: string, level: number) {
  return iconMarkup(gearIconUrl(type, level));
}

export function itemIcon(id: string): string {
  return iconMarkup(itemIconUrl(id));
}

function iconMarkup(url: string | undefined): string {
  return url
    ? `<img class="chenxi-gear-icon" src="${url}" alt="" width="48" height="48" decoding="async">`
    : "";
}

export function removeFailedGearIcon(event: Event) {
  const icon = event.target;
  if (!(icon instanceof HTMLImageElement) || !icon.matches(".chenxi-gear-icon"))
    return;
  icon.parentElement?.classList.remove("has-icon");
  icon.remove();
}
