import { CircleError } from '@/domain/fish-circle';
import {
  convertHeicToJpeg,
  detectImageType,
  imageFileSizeLimit,
  normalizeImageFile,
} from '@/shared/lib/image-file';

export async function prepareCircleImage(file: File, signal: AbortSignal): Promise<File> {
  signal.throwIfAborted();
  if (file.size > imageFileSizeLimit) throw new CircleError('请选择不超过 10MB 的图片');
  const type = await detectImageType(file);
  signal.throwIfAborted();
  if (!type) throw new CircleError('请选择 JPG、PNG、GIF、WebP 或 HEIC 图片');
  if (type !== 'image/heic') return normalizeImageFile(file, type);

  try {
    const jpeg = await convertHeicToJpeg(file, signal);
    return normalizeImageFile(file, 'image/jpeg', jpeg);
  } catch (error) {
    signal.throwIfAborted();
    throw new CircleError(error instanceof Error ? error.message : '无法转换 HEIC 图片');
  }
}
