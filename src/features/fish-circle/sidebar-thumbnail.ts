import { fetchImageBlob } from '@/shared/lib/image-file';

const maxConcurrent = 2;
const thumbnailThreshold = 1024 * 1024;
const maxDimension = 384;
const loadTimeout = 20_000;
const waiting = new Set<() => void>();
let running = 0;

export type SidebarImageResult = 'original' | 'thumbnail' | 'error';

export function loadSidebarImage(
  src: string,
  image: HTMLImageElement,
  canvas: HTMLCanvasElement,
  onSettled: (state: SidebarImageResult) => void,
) {
  const controller = new AbortController();
  const { signal } = controller;
  const start = () => {
    running++;
    void presentImage(src, image, canvas, signal)
      .then(
        (result) => {
          if (!signal.aborted) onSettled(result);
        },
        () => {
          if (!signal.aborted) onSettled('error');
        },
      )
      .finally(() => {
        running--;
        const next = waiting.values().next().value;
        if (!next) return;
        waiting.delete(next);
        next();
      });
  };
  if (running < maxConcurrent) start();
  else waiting.add(start);

  return () => {
    waiting.delete(start);
    controller.abort();
    canvas.width = 0;
    canvas.height = 0;
  };
}

async function presentImage(
  src: string,
  image: HTMLImageElement,
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
): Promise<Exclude<SidebarImageResult, 'error'>> {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(loadTimeout)]);
  const blob = await fetchImageBlob(src, deadline);
  deadline.throwIfAborted();
  const objectUrl = blob && URL.createObjectURL(blob);
  const releaseSource = () => {
    image.removeAttribute('src');
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  };
  const resetSource = () => image.removeAttribute('src');
  deadline.addEventListener('abort', resetSource, { once: true });
  let showOriginal = false;
  try {
    image.src = objectUrl ?? src;
    await image.decode();
    deadline.throwIfAborted();
    showOriginal = !blob || blob.size <= thumbnailThreshold;
    if (showOriginal) return 'original';

    const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Thumbnail canvas is unavailable');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return 'thumbnail';
  } finally {
    deadline.removeEventListener('abort', resetSource);
    if (showOriginal) signal.addEventListener('abort', releaseSource, { once: true });
    else releaseSource();
  }
}
