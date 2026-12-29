const decoded = new Map<string, Promise<HTMLImageElement | undefined>>();
const ready = new Set<string>();

export function isImageDecoded(url: string) {
  return ready.has(url);
}

export function decodeImage(url: string) {
  let pending = decoded.get(url);
  if (!pending) {
    const image = new Image();
    image.src = url;
    pending = image.decode().then(
      () => {
        ready.add(url);
        return image;
      },
      () => undefined,
    );
    decoded.set(url, pending);
  }
  return pending;
}
