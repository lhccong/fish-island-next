import { afterEach, expect, it, vi } from 'vitest';
import { createAnnualReportClient } from './index';
import { decode } from './decode';

afterEach(() => {
  vi.unstubAllGlobals();
});

const snapshot = {
  year: 2026,
  generatedAt: '2026-12-01T10:00:00+08:00',
  island: { asOf: '2026-12-01T09:55:00+08:00', records: [] },
  nickname: '合成昵称',
  persona: {
    key: 'quiet',
    name: '听海旅人',
    motto: '找一片树荫，等一阵海风。',
    reason: '合成匹配依据',
  },
  topThief: null,
  topOwner: null,
  mostLostCrop: null,
  mostStolenCrop: null,
  chat: { messages: 1, phrase: null, repetitions: 0, packetsSent: 0 },
  moments: 0,
  topMoment: null,
  tipsSent: 0,
  tipsReceived: 0,
  packetsReceived: 0,
  packetPoints: 0,
  forgeFailures: null,
  towerFloor: 0,
  equipmentDraws: 0,
  sponsorship: 0,
  titles: [],
  earned: null,
  spent: null,
};
const registeredAt = '2024-01-01T08:12:05+08:00';
const valid = {
  ...snapshot,
  registeredAt,
  chat: { ...snapshot.chat, latestSpeechAt: snapshot.generatedAt },
};

it('校验人格与注册时间，允许跨年注册，拒绝超出年报区间的发言时间', () => {
  expect(decode({ year: 2026, report: valid }).report?.persona).toEqual(snapshot.persona);
  for (const persona of [
    undefined,
    { ...snapshot.persona, key: 'unknown' },
    { ...snapshot.persona, reason: '' },
  ]) {
    expect(() => decode({ year: 2026, report: { ...valid, persona } })).toThrow();
  }
  expect(() => decode({ year: 2026, report: { ...valid, registeredAt: null } })).toThrow();
  const read = (latestSpeechAt: string) =>
    decode({
      year: 2026,
      report: { ...snapshot, registeredAt, chat: { ...snapshot.chat, latestSpeechAt } },
    });
  expect(read(snapshot.generatedAt).report?.registeredAt).toBe(registeredAt);
  expect(() => read('2025-12-31T23:59:59+08:00')).toThrow();
  expect(() => read('2026-12-01T10:00:01+08:00')).toThrow();
  expect(() => read('2026-01-01T25:70:00+08:00')).toThrow();
});

it('鱼小圈区分无动态、无评论、首评、热评及同一条评论', () => {
  const read = (topMoment: unknown, moments = 2) =>
    decode({ year: 2026, report: { ...valid, moments, topMoment } }).report?.topMoment;
  const post = { title: '无文字动态', likes: 0, comments: [] };
  const first = { kind: 'first', author: '月牙', content: '[图片]', likes: 0 };
  const hot = { kind: 'hot', author: '星星', content: '合成评论', likes: 6 };
  expect(read(null, 0)).toBeNull();
  for (const comments of [[], [first], [hot, first], [{ ...hot, kind: 'both' }]]) {
    const top = { ...post, comments };
    expect(read(top)).toEqual(top);
  }
  expect(() => read(null)).toThrow();
  expect(() => read(post, 0)).toThrow();
  expect(() => read({ ...post, title: '  ' })).toThrow();
  for (const comments of [
    [hot],
    [hot, hot],
    [hot, first, first],
    [{ ...first, author: '' }],
    [{ ...first, likes: -1 }],
    [{ ...first, kind: 'both' }],
  ]) {
    expect(() => read({ ...post, comments })).toThrow();
  }
});

it('全岛纪录允许空榜或缺项，校验截止时间、时段、金额和重复类别', () => {
  const read = (records: unknown[], asOf = valid.island.asOf) =>
    decode({ year: 2026, report: { ...valid, island: { asOf, records } } }).report?.island;
  const early = { name: '合成岛友', kind: 'early', metric: '05:00:00' };
  const late = { ...early, kind: 'late', metric: '04:59:59' };
  expect(read([])?.records).toEqual({});
  expect(read([early, late])?.records.early?.metric).toBe('05:00:00');
  expect(read([{ ...late, metric: '22:00:00' }])?.records.late?.metric).toBe('22:00:00');
  expect(() => read([], '2026-12-01T10:00:01+08:00')).toThrow();
  expect(() => read([], '2025-12-31T23:59:59+08:00')).toThrow();
  expect(() => read([early, early])).toThrow();
  for (const [kind, metric] of [
    ['early', '04:59:59'],
    ['early', '12:00:00'],
    ['late', '05:00:00'],
    ['late', '24:00:00'],
    ['sponsor', '-12.30'],
    ['tipper', '0'],
    ['packets', '3.5'],
    ['unknown', '100'],
  ])
    expect(() => read([{ ...early, kind, metric }])).toThrow();
});

function setup() {
  const fetch = vi.fn<typeof globalThis.fetch>();
  const expire = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const port = createAnnualReportClient(
    'https://island.test/',
    () => ({ name: 'synthetic-session', value: 'synthetic' }),
    expire,
  );
  return { port, expire, fetch };
}

it('only an explicit null snapshot can open the generation prompt', async () => {
  const { port, fetch } = setup();
  const signal = new AbortController().signal;
  for (const data of [{ year: 2026 }, { year: 2026, report: {} }, '<p>旧年报</p>']) {
    fetch.mockResolvedValueOnce(Response.json({ code: 0, data }));
    await expect(port.read(signal)).rejects.toThrow();
  }
  const empty = { year: 2026, report: null };
  fetch.mockImplementation(async () => Response.json({ code: 0, data: empty }));
  await expect(port.read(signal)).resolves.toEqual(empty);
  await expect(port.generate(2026, signal)).rejects.toThrow('未取得年终总结');
  expect(fetch).toHaveBeenLastCalledWith(
    'https://island.test/api/user/annual-report?year=2026',
    expect.objectContaining({ method: 'POST', cache: 'no-store' }),
  );
});

it('an expired session initiates restoration, a late response after closing does not', async () => {
  const { port, fetch, expire } = setup();
  fetch.mockImplementation(async () => Response.json({ code: 40100 }));
  const controller = new AbortController();
  await expect(port.read(controller.signal)).rejects.toThrow('登录已过期');
  const late = port.read(controller.signal);
  controller.abort();
  await expect(late).rejects.toMatchObject({ name: 'AbortError' });
  expect(expire).toHaveBeenCalledTimes(1);
});
