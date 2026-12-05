const extensions = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
} as const;
type RasterImageType = keyof typeof extensions;
const heicBrands = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs']);

export const imageFileSizeLimit = 10 * 1024 * 1024;

export async function detectImageType(file: Blob): Promise<RasterImageType | 'image/heic' | null> {
  const buffer = await file.slice(0, 4096).arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const tag = (offset: number, size = 4) =>
    String.fromCharCode(...bytes.subarray(offset, offset + size));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (tag(0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png';
  if (tag(0, 6) === 'GIF87a' || tag(0, 6) === 'GIF89a') return 'image/gif';
  if (tag(0) === 'RIFF' && tag(8) === 'WEBP') return 'image/webp';
  if (bytes.length >= 16 && tag(4) === 'ftyp') {
    const end = Math.min(new DataView(buffer).getUint32(0), bytes.length);
    if (end >= 16 && heicBrands.has(tag(8))) return 'image/heic';
    for (let offset = 16; offset + 4 <= end; offset += 4) {
      if (heicBrands.has(tag(offset))) return 'image/heic';
    }
  }
  return null;
}

export function normalizeImageFile(file: File, type: RasterImageType, data: Blob = file): File {
  const matchesExtension =
    file.name.endsWith(`.${extensions[type]}`) ||
    (type === 'image/jpeg' && file.name.endsWith('.jpeg'));
  if (data === file && file.type === type && matchesExtension) return file;
  const stem = file.name.replace(/\.[^.]+$/, '') || 'image';
  const name = data === file && matchesExtension ? file.name : `${stem}.${extensions[type]}`;
  return new File([data], name, { type });
}

async function decodeHeic(file: Blob, signal: AbortSignal): Promise<Blob> {
  const wait = AbortSignal.any([signal, AbortSignal.timeout(30_000)]);
  wait.throwIfAborted();
  const worker = new Worker(new URL('./heic.worker.ts', import.meta.url), { type: 'module' });
  let stop: () => void;
  return new Promise<Blob>((resolve, reject) => {
    stop = () => reject(wait.reason);
    wait.addEventListener('abort', stop, { once: true });
    worker.onmessage = ({ data }: MessageEvent<Blob | null>) => {
      if (data instanceof Blob && data.type === 'image/jpeg') resolve(data);
      else reject(new Error('HEIC decode failed'));
    };
    worker.onerror = reject;
    worker.onmessageerror = reject;
    worker.postMessage(file);
  }).finally(() => {
    wait.removeEventListener('abort', stop);
    worker.terminate();
  });
}

export async function convertHeicToJpeg(file: Blob, signal: AbortSignal): Promise<Blob> {
  let jpeg: Blob;
  try {
    jpeg = await decodeHeic(file, signal);
    if ((await detectImageType(jpeg)) !== 'image/jpeg') throw new Error('Invalid JPEG data');
  } catch {
    signal.throwIfAborted();
    throw new Error('无法转换 HEIC 图片，请重试或改用 JPG 图片');
  }
  signal.throwIfAborted();
  if (jpeg.size > imageFileSizeLimit) throw new Error('转换后的图片超过 10MB，请选择较小的图片');
  return jpeg;
}
