import { afterEach, expect, it, vi } from 'vitest';
import { createFishCircleClient } from './index';
import { moment } from './decode';

afterEach(() => vi.unstubAllGlobals());

it('decodes all four combinations of circle and right pins', () => {
  for (const top of [false, true]) {
    for (const rightTop of [false, true]) {
      expect(
        moment({ id: 1, userId: 2, isTop: Number(top), isRightTop: Number(rightTop) }),
      ).toMatchObject({ top, rightTop });
    }
  }
});

it('only writes the requested pin and requires server confirmation', async () => {
  const client = createFishCircleClient(
    '',
    () => ({ name: 'test-session', value: 'synthetic-value' }),
    vi.fn(),
  );
  const signal = new AbortController().signal;
  const bodies: unknown[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (url !== '/api/moments/top') throw new Error('unexpected URL');
    bodies.push(JSON.parse(String(init.body)));
    return Response.json({ code: 0, data: bodies.length < 3 });
  });
  await client.setPin('1', 'rightTop', true, signal);
  await client.setPin('1', 'top', false, signal);
  expect(bodies).toEqual([
    { momentId: '1', rightTop: true },
    { momentId: '1', top: false },
  ]);
  await expect(client.setPin('1', 'rightTop', false, signal)).rejects.toThrow('服务器未确认');
});
