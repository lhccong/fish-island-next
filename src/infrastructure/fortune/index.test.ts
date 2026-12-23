import { expect, it } from 'vitest';
import { createFortuneStorage } from './index';

it('保留最近一次签号和日期，忽略旧问卷、无效日期和越界签号', () => {
  let raw = '';
  const storage = createFortuneStorage(() => ({
    getItem: () => raw,
    setItem: (_, value) => {
      raw = value;
    },
  }));
  const day = '2026-01-02';
  for (const invalid of [
    { day, answers: { time: 0 }, revealed: true },
    { day, index: -1 },
    { day, index: 60 },
    { day, index: 0.1 },
    { day: '2026-02-29', index: 1 },
  ]) {
    raw = JSON.stringify(invalid);
    expect(storage.load()).toBeNull();
  }
  storage.save({ day, index: 0 });
  expect(storage.load()).toEqual({ day, index: 0 });
});
