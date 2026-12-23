const MAX_AVATARS = 64;
const MAX_PIXELS = 8_000_000;

export function createAvatarCache() {
  const idle: { url: string; image: HTMLImageElement; size: number }[] = [];
  let pixels = 0;

  function take(url: string) {
    const index = idle.findLastIndex((entry) => entry.url === url);
    if (index < 0) return;
    const entry = idle.splice(index, 1)[0]!;
    pixels -= entry.size;
    return entry.image;
  }

  function release(url: string, image: HTMLImageElement) {
    const size = image.naturalWidth * image.naturalHeight;
    if (!image.complete || !size || size > MAX_PIXELS) return;
    idle.push({ url, image, size });
    pixels += size;
    while (idle.length > MAX_AVATARS || pixels > MAX_PIXELS) pixels -= idle.shift()!.size;
  }

  return { take, release };
}

export type AvatarCache = ReturnType<typeof createAvatarCache>;
