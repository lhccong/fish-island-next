import { expect, it } from 'vitest';
import { formatContentShare, parseContentShare } from './content-share';

const origin = 'https://fish.test';

it('keeps stable IDs and plain captions in share messages', () => {
  const content = formatContentShare('post', '1234567890123456789', '测试\n[img]<标题>', origin);
  expect(content).toBe(`【岛闻】测试 img标题\n${origin}/post/1234567890123456789`);
  expect(parseContentShare(content!, origin)).toEqual({
    kind: 'post',
    source: '岛闻',
    title: '测试 img标题',
    path: '/post/1234567890123456789',
  });
  expect(formatContentShare('moment', '123', '岛友的动态', origin)).toBe(
    `【鱼小圈】岛友的动态\n${origin}/moments/fish-circle?momentId=123`,
  );
  expect(formatContentShare('post', '../123', '无效编号', origin)).toBeNull();
});

it.each([
  'https://fish.test.example/post/123',
  'https://fish.test@elsewhere.test/post/123',
  'https://fish.test//post/123',
  `${origin}/post/edit/123`,
  `${origin}/post/123?redirect=https://elsewhere.test`,
  `${origin}/moments/fish-circle?momentId=123`,
])('leaves an unexpected address as ordinary text (%s)', (address) => {
  expect(parseContentShare(`【岛闻】标题\n${address}`, origin)).toBeNull();
});
