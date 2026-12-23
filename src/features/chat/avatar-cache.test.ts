import { expect, it } from 'vitest';
import { createAvatarCache } from './avatar-cache';

function avatar(width = 80, height = 80, complete = true) {
  return { naturalWidth: width, naturalHeight: height, complete } as HTMLImageElement;
}

it('only lends an idle image once, within the same account scope and URL version', () => {
  const cache = createAvatarCache();
  const image = avatar();
  cache.release('a?v=1', image);
  expect(createAvatarCache().take('a?v=1')).toBeUndefined();
  expect(cache.take('a?v=2')).toBeUndefined();
  expect(cache.take('a?v=1')).toBe(image);
  expect(cache.take('a?v=1')).toBeUndefined();
});

it('can restore several visible rows of one sender without moving their images', () => {
  const cache = createAvatarCache();
  const first = avatar();
  const second = avatar();
  cache.release('a', first);
  cache.release('a', second);
  expect(cache.take('a')).toBe(second);
  expect(cache.take('a')).toBe(first);
  expect(cache.take('a')).toBeUndefined();
});

it('rejects unfinished, broken and oversized images without replacing a working one', () => {
  const cache = createAvatarCache();
  const image = avatar();
  cache.release('a', image);
  cache.release('a', avatar(80, 80, false));
  cache.release('a', avatar(0, 0));
  cache.release('a', avatar(4000, 3000));
  expect(cache.take('a')).toBe(image);
});

it('evicts the least recently returned image when either budget is exceeded', () => {
  const cache = createAvatarCache();
  for (let i = 0; i < 64; i++) cache.release(String(i), avatar());
  const recent = cache.take('0')!;
  cache.release('0', recent);
  cache.release('64', avatar());
  expect(cache.take('1')).toBeUndefined();
  expect(cache.take('0')).toBe(recent);
  const large = avatar(2000, 2000);
  cache.release('a', large);
  cache.release('a', cache.take('a')!);
  cache.release('b', avatar(2000, 2000));
  expect(cache.take('64')).toBeUndefined();
  expect(cache.take('a')).toBeDefined();
  expect(cache.take('b')).toBeDefined();
});
