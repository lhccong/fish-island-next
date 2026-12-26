import { apiFetch } from '@/infrastructure/http';
import {
  decodeTitleId,
  titleArtworkUrl,
  type ChatTitle,
  type ChatTitleCatalogPort,
} from '@/domain/chat';

function decodeCatalog(value: unknown): ReadonlyMap<string, ChatTitle> {
  if (
    !value ||
    typeof value !== 'object' ||
    !('code' in value) ||
    value.code !== 0 ||
    !('data' in value) ||
    !Array.isArray(value.data)
  )
    throw new Error('称号目录格式异常');
  const catalog = new Map<string, ChatTitle>();
  for (const entry of value.data as unknown[]) {
    if (!entry || typeof entry !== 'object') throw new Error('称号目录格式异常');
    const { titleId, name, titleImg } = entry as Record<string, unknown>;
    const id = decodeTitleId(titleId);
    if (!id || !/^[1-9]/.test(id) || typeof name !== 'string' || !name.trim())
      throw new Error('称号资料不完整');
    const artwork = titleArtworkUrl(titleImg, id);
    catalog.set(id, { id, name: name.trim(), ...(artwork ? { artwork } : {}) });
  }
  return catalog;
}

export function createChatTitleCatalog(baseUrl: string): ChatTitleCatalogPort {
  return {
    async load(signal) {
      const response = await apiFetch(`${baseUrl.replace(/\/+$/, '')}/api/user/title/catalog`, {
        credentials: 'omit',
        cache: 'no-store',
        signal,
        includeSession: true,
        timeoutMs: 10000,
      });
      if (!response.ok) throw new Error('称号目录加载失败');
      return decodeCatalog(await response.json());
    },
  };
}
