import { CircleError } from '@/domain/fish-circle';

const limit = 10 * 1024 * 1024;
const extensions = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
} as const;
const heicBrands = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs']);

function imageType(buffer: ArrayBuffer) {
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

async function convertHeic(file: File, signal: AbortSignal): Promise<Blob> {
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

export async function prepareCircleImage(file: File, signal: AbortSignal): Promise<File> {
  signal.throwIfAborted();
  if (file.size > limit) throw new CircleError('请选择不超过 10MB 的图片');
  const type = imageType(await file.slice(0, 4096).arrayBuffer());
  signal.throwIfAborted();
  if (!type) throw new CircleError('请选择 JPG、PNG、GIF、WebP 或 HEIC 图片');

  const stem = file.name.replace(/\.[^.]+$/, '') || 'image';
  if (type === 'image/heic') {
    let jpeg: Blob;
    try {
      jpeg = await convertHeic(file, signal);
    } catch (error) {
      if (signal.aborted) throw error;
      throw new CircleError('无法转换 HEIC 图片，请重试或改用 JPG 图片');
    }
    signal.throwIfAborted();
    if (jpeg.size > limit) throw new CircleError('转换后的图片超过 10MB，请选择较小的图片');
    return new File([jpeg], `${stem}.jpg`, { type: 'image/jpeg' });
  }

  const matchesExtension =
    file.name.endsWith(`.${extensions[type]}`) ||
    (type === 'image/jpeg' && file.name.endsWith('.jpeg'));
  if (file.type === type && matchesExtension) return file;
  const name = matchesExtension ? file.name : `${stem}.${extensions[type]}`;
  return new File([file], name, { type });
}
