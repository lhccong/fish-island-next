import { afterEach, expect, it, vi } from 'vitest';
import { createFishCircleClient } from './index';
import { moment } from './decode';
const signal = () => new AbortController().signal;
const token = () => ({ name: 'test-session', value: 'synthetic-value' });
afterEach(() => vi.unstubAllGlobals());
function respond(data: unknown, code = 0) {
  const fetcher = vi
    .fn()
    .mockImplementation(async () => new Response(JSON.stringify({ code, data }), { status: 200 }));
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}
it('round-trips music using the existing media fields and keeps the caption independent', async () => {
  const fetcher = respond('10');
  const client = createFishCircleClient('', token, vi.fn());
  const music = {
    source: 'tencent',
    id: 'track-1',
    name: '合成歌曲',
    artist: '合成歌手',
  } as const;
  const media = [{ type: 'image' as const, url: 'https://example.com/photo.png' }];
  const draft = { content: '想分享这首歌', location: '', media };
  await client.save({ ...draft, music }, null, signal());
  const { content, mediaJson } = JSON.parse(fetcher.mock.calls[0]?.[1].body ?? '');
  expect(mediaJson[1]).toEqual({
    type: 'music',
    url: expect.stringContaining('https://y.qq.com/n/ryqq/songDetail/track-1#[music]'),
  });
  const decoded = moment({ id: '10', userId: '2', content, mediaJson });
  expect(decoded).toMatchObject({ content: draft.content, media, music });

  const mismatch = mediaJson[1].url.replace('track-1#', 'another-track#');
  const unsafe = mediaJson[1].url.replace('https://y.qq.com', 'https://example.com');
  expect(
    moment({
      id: '10',
      userId: '2',
      mediaJson: [media[0], { type: 'music', url: mismatch }, { type: 'music', url: unsafe }],
    }),
  ).toMatchObject({ media });
  expect(
    moment({ id: '10', userId: '2', mediaJson: [{ type: 'music', url: unsafe }] }).music,
  ).toBeUndefined();
  const update = respond(true);
  await client.save(draft, decoded, signal());
  expect(JSON.parse(update.mock.calls[0]?.[1].body ?? '')).toEqual({
    id: '10',
    content: draft.content,
    location: '',
    mediaJson: media,
  });
});
