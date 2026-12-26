import { apiFetch } from '@/infrastructure/http';
import type { AnnualReportPort } from '@/domain/annual-report';
import { AuthError, type SessionToken } from '@/domain/auth';
import { decode, object } from './decode';

export function createAnnualReportClient(
  baseUrl: string,
  credential: () => SessionToken | null,
  onUnauthorized: () => void,
): AnnualReportPort {
  const endpoint = baseUrl.replace(/\/+$/, '') + '/api/user/annual-report';
  function expired(): never {
    onUnauthorized();
    throw new AuthError('unauthorized', '登录已过期，请重新登录');
  }
  async function request(signal: AbortSignal, year?: number) {
    const token = credential();
    if (!token) return expired();
    const response = await apiFetch(year ? endpoint + '?year=' + year : endpoint, {
      method: year ? 'POST' : 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: { [token.name]: token.value },
      signal,
      timeoutMs: 45000,
    });
    signal.throwIfAborted();
    if (response.status === 401) return expired();
    if (!response.ok) throw new Error('年终总结服务暂不可用');
    const envelope = object(await response.json());
    signal.throwIfAborted();
    if (envelope.code === 40100) return expired();
    if (envelope.code !== 0) throw new Error('年终总结服务暂不可用');
    return decode(envelope.data);
  }
  return {
    read: (signal) => request(signal),
    async generate(year, signal) {
      const { report } = await request(signal, year);
      if (!report) throw new Error('未取得年终总结');
      return report;
    },
  };
}
