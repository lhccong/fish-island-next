import {
  convertHeicToJpeg,
  detectImageType,
  imageFileSizeLimit,
  normalizeImageFile,
} from '@/shared/lib/image-file';
import { isAnimatedImage } from './animated-image';

const MiB = 1024 * 1024;
const targetBytes = 256 * 1024;
export const chatImageAccept =
  'image/png,image/jpeg,image/webp,image/gif,image/heic,image/heif,.heic,.heif';

export async function prepareChatImage(source: File, signal: AbortSignal): Promise<File> {
  if (!source.size || source.size > imageFileSizeLimit)
    throw new Error('图片需在 10MB 以内且不能为空');
  signal.throwIfAborted();
  const type = await detectImageType(source);
  signal.throwIfAborted();
  if (!type) throw new Error('仅支持 PNG、JPEG、WebP、GIF 或 HEIC 图片');
  if (type === 'image/heic') {
    const jpeg = await convertHeicToJpeg(source, signal);
    return normalizeImageFile(source, 'image/jpeg', jpeg);
  }

  const file = source.type === type ? source : normalizeImageFile(source, type);
  if (file.size <= 5 * MiB) return file;
  if (await isAnimatedImage(file)) {
    signal.throwIfAborted();
    return file;
  }
  signal.throwIfAborted();
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('图片无法读取，请重新选择或复制有效图片');
  });
  try {
    signal.throwIfAborted();
    let scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('无法处理图片，请尝试更小的图片');
    while (true) {
      signal.throwIfAborted();
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.85, 0.7, 0.55]) {
        signal.throwIfAborted();
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/webp', quality),
        );
        signal.throwIfAborted();
        if (!blob) throw new Error('图片压缩失败，请重试');
        if (blob.size <= targetBytes) {
          return new File([blob], `pasted-image.${blob.type === 'image/webp' ? 'webp' : 'png'}`, {
            type: blob.type,
          });
        }
      }
      const longest = Math.max(canvas.width, canvas.height);
      if (longest <= 320) break;
      scale *= Math.max(320 / longest, 0.75);
    }
    throw new Error('图片压缩后仍过大，请缩小图片后重试');
  } finally {
    bitmap.close();
  }
}
