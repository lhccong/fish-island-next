import { fetchHeicPreview } from '@/shared/lib/image-file';

export async function recoverChatImage(url: string, signal: AbortSignal): Promise<Blob | null> {
  const source = new URL(url);
  if (source.origin !== 'https://oss.yucoder.cn' || !source.pathname.startsWith('/moyu/user_file/'))
    return null;
  return fetchHeicPreview(url, signal);
}
