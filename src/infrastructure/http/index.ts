import type { SessionToken } from '@/domain/auth';

interface Verification {
  baseUrl: string;
  session(): SessionToken | null;
  request(token: SessionToken | null, signal?: AbortSignal): Promise<boolean>;
}

let verification: Verification | undefined;

export function bindApiVerification(binding: Verification) {
  verification = binding;
  return () => {
    if (verification === binding) verification = undefined;
  };
}

function current(binding: Verification, token: SessionToken | null) {
  const active = binding.session();
  return binding === verification && active?.name === token?.name && active?.value === token?.value;
}

export async function verifyApiSession(token: SessionToken | null, signal?: AbortSignal) {
  const binding = verification;
  if (!binding || signal?.aborted || !current(binding, token)) return false;
  const passed = await binding.request(token, signal);
  return passed && !signal?.aborted && current(binding, token);
}

interface ApiOptions extends Omit<RequestInit, 'signal' | 'body'> {
  signal: AbortSignal | undefined;
  body?: string | FormData | null;
  timeoutMs?: number;
  includeSession?: boolean;
  renewHeaders?: () => Promise<HeadersInit>;
}

// 只处理本站 JSON。超时只覆盖单次网络传输，调用者的取消信号贯穿验证和重试。
export async function apiFetch(
  url: string,
  options: ApiOptions,
): Promise<Pick<Response, 'status' | 'ok' | 'json'>> {
  const { signal, timeoutMs = 15000, includeSession, renewHeaders, ...init } = options;
  const binding = verification;
  const local = binding && url.startsWith(binding.baseUrl.replace(/\/+$/, '') + '/api/');
  const token = local ? binding.session() : null;
  if (token && includeSession) {
    const headers = new Headers(init.headers);
    headers.set(token.name, token.value);
    init.headers = headers;
  }
  function send() {
    signal?.throwIfAborted();
    const timeout = AbortSignal.timeout(timeoutMs);
    return fetch(url, { ...init, signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
  }

  const response = await send();
  if (!local || response.status === 204 || (!response.ok && response.status !== 403))
    return response;
  // 复用解析结果，避免复制历史消息或上传响应，解码错误仍由业务适配器处理。
  const json = response.json();
  const payload: unknown = await json.catch(() => null);
  const original = { status: response.status, ok: response.ok, json: () => json };
  if (!payload || typeof payload !== 'object' || !('code' in payload) || payload.code !== 40301)
    return original;
  if (!current(binding, token)) return original;
  const sent = token && new Headers(init.headers).get(token.name);
  if (sent && sent !== token?.value) return original;
  if (!(await verifyApiSession(token, signal))) {
    signal?.throwIfAborted();
    return original;
  }
  if (renewHeaders) init.headers = await renewHeaders();
  if (!current(binding, token)) return original;
  return send();
}
