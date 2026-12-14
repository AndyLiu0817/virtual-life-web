const decoded = new Map<string, Promise<HTMLImageElement | undefined>>();

export function decodeImage(url: string) {
  let pending = decoded.get(url);
  if (!pending) {
    const image = new Image();
    image.src = url;
    pending = image.decode().then(
      () => image,
      () => undefined,
    );
    decoded.set(url, pending);
  }
  return pending;
}
