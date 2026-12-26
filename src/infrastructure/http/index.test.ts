import { afterEach, expect, it, vi } from 'vitest';
import { apiFetch, bindApiVerification } from './index';

const baseUrl = 'https://example.test';
const url = baseUrl + '/api/chat/message/send';
const token = { name: 'synthetic', value: 'first' };
const options = {
  method: 'POST',
  body: '{}',
  signal: new AbortController().signal,
  headers: { synthetic: 'first' },
};
let dispose: () => void;
afterEach(() => {
  dispose();
  vi.unstubAllGlobals();
});

function setup() {
  const session = vi.fn(() => token);
  const request = vi.fn(async () => true);
  const network = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () =>
    Response.json({ code: 40301 }),
  );
  vi.stubGlobal('fetch', network);
  dispose = bindApiVerification({ baseUrl, session, request });
  return { session, request, network };
}

it('retries an explicitly blocked write once, with a fresh timeout and the same body', async () => {
  const { network, request } = setup();
  const response = await apiFetch(url, options);
  expect(await response.json()).toEqual({ code: 40301 });
  expect(request).toHaveBeenCalledOnce();
  expect(network).toHaveBeenCalledTimes(2);
  expect(network.mock.calls[1]![1]).toMatchObject({ method: 'POST', body: '{}' });
  expect(network.mock.calls[1]![1].signal).not.toBe(network.mock.calls[0]![1].signal);
});

it('does not replay after close, account change, cancellation or an uncertain result', async () => {
  const { network, request, session } = setup();
  request.mockResolvedValueOnce(false);
  await apiFetch(url, options);
  request.mockImplementationOnce(async () => {
    session.mockReturnValue({ ...token, value: 'second' });
    return true;
  });
  await apiFetch(url, options);
  session.mockReturnValue(token);
  const cancel = new AbortController();
  request.mockImplementationOnce(async () => {
    cancel.abort();
    return true;
  });
  await expect(apiFetch(url, { ...options, signal: cancel.signal })).rejects.toMatchObject({
    name: 'AbortError',
  });
  network.mockRejectedValueOnce(new TypeError('offline'));
  await expect(apiFetch(url, options)).rejects.toThrow('offline');
  network.mockResolvedValueOnce(Response.json({ code: 40300 }));
  expect(await (await apiFetch(url, options)).json()).toEqual({ code: 40300 });
  expect(network).toHaveBeenCalledTimes(5);
  expect(request).toHaveBeenCalledTimes(3);
});

it('only attaches the active credential to opt-in reads on the configured API', async () => {
  const { network, request } = setup();
  const init = { includeSession: true, signal: options.signal };
  await apiFetch('https://example.test.other.test/api/hot/list', init);
  expect(network.mock.calls[0]![1].headers).toBeUndefined();
  expect(request).not.toHaveBeenCalled();
  network.mockResolvedValueOnce(Response.json({ code: 0 }));
  await apiFetch(baseUrl + '/api/hot/list', init);
  expect(new Headers(network.mock.calls[1]![1].headers).get(token.name)).toBe(token.value);
});
