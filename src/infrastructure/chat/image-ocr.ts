import { apiFetch } from '@/infrastructure/http';
import type { SessionToken } from '@/domain/auth';
import type { ChatImageOcrPort } from '@/domain/chat';

export function createChatImageOcr(
  baseUrl: string,
  token: () => SessionToken | null,
  onExpired: () => void,
): ChatImageOcrPort {
  return {
    async recognize(url, signal) {
      const credential = token();
      if (!credential) throw new Error('请登录后提取图中文字');
      try {
        const response = await apiFetch(`${baseUrl.replace(/\/+$/, '')}/api/chat/image/ocr`, {
          method: 'POST',
          credentials: 'include',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json', [credential.name]: credential.value },
          body: JSON.stringify({ url }),
          signal,
          timeoutMs: 35_000,
        });
        const payload: unknown = response.status === 401 ? null : await response.json();
        signal.throwIfAborted();
        if (response.status === 401 || (isEnvelope(payload) && payload.code === 40100)) {
          onExpired();
          throw new Error('登录已过期，请重新登录');
        }
        if (!response.ok || !isEnvelope(payload) || payload.code !== 0) {
          const message =
            isEnvelope(payload) && 'message' in payload && typeof payload.message === 'string'
              ? payload.message.trim().slice(0, 200)
              : '';
          throw new Error(message || '图片文字识别失败，请重试');
        }
        if (!('data' in payload) || typeof payload.data !== 'string')
          throw new Error('识别结果格式异常，请重试');
        return payload.data.trim();
      } catch (error) {
        signal.throwIfAborted();
        if (error instanceof DOMException && error.name === 'TimeoutError')
          throw new Error('图片文字识别超时，请重试');
        if (error instanceof TypeError) throw new Error('网络连接失败，请检查网络后重试');
        if (error instanceof SyntaxError) throw new Error('识别服务暂不可用，请稍后重试');
        throw error;
      }
    },
  };
}

function isEnvelope(payload: unknown): payload is { code: number } {
  return (
    !!payload &&
    typeof payload === 'object' &&
    'code' in payload &&
    typeof payload.code === 'number'
  );
}
