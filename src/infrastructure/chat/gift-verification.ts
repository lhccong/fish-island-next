import type { SessionToken } from '@/domain/auth';
import { GiftVerificationRequired, type GiftVerificationPort } from '@/domain/chat';

function image(value: unknown) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9+/]+=*$/.test(value))
    throw new Error('拼图加载失败，请重试');
  return `data:image/png;base64,${value}`;
}

export function giftVerificationRequired(
  baseUrl: string,
  credential: SessionToken,
  session: () => SessionToken | null,
  onExpired: () => void,
) {
  function assertSession(signal: AbortSignal) {
    signal.throwIfAborted();
    const current = session();
    if (current?.name !== credential.name || current.value !== credential.value)
      throw new Error('登录状态已变化，请重新操作');
  }
  async function post(signal: AbortSignal, answer?: { id: string; x: number }) {
    assertSession(signal);
    const response = await fetch(
      `${baseUrl.replace(/\/+$/, '')}/api/gift/verification/${answer ? 'check' : 'puzzle'}`,
      {
        method: 'POST',
        cache: 'no-store',
        credentials: 'include',
        headers: { [credential.name]: credential.value, 'Content-Type': 'application/json' },
        signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
        ...(answer ? { body: JSON.stringify(answer) } : {}),
      },
    ).catch(() => {
      throw new Error('网络异常，请重试');
    });
    const payload = response.ok ? await response.json().catch(() => null) : null;
    assertSession(signal);
    if (response.status === 401 || payload?.code === 40100) {
      onExpired();
      throw new Error('登录已过期，请重新登录');
    }
    if (payload?.code !== 0)
      throw new Error(
        typeof payload?.message === 'string'
          ? payload.message.slice(0, 200)
          : '验证服务暂不可用，请重试',
      );
    return payload.data;
  }
  const port: GiftVerificationPort = {
    async puzzle(signal) {
      const data = await post(signal);
      if (typeof data?.id !== 'string' || !data.id) throw new Error('未获取到拼图，请重试');
      return { id: data.id, background: image(data.background), piece: image(data.piece) };
    },
    async verify(id, x, signal) {
      if ((await post(signal, { id, x })) !== true) throw new Error('验证未通过，请重试');
    },
  };
  return new GiftVerificationRequired(port);
}
