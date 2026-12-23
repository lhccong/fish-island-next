import { expect, it, vi } from 'vitest';
import { dayKey, drawFortune, fortuneCount, readFortune } from './rules';

it('60 种运势各有独立的签名、诗句、解读和宜忌', () => {
  expect(fortuneCount).toBe(60);
  const signs = Array.from({ length: fortuneCount }, (_, index) => readFortune(index));
  for (const key of ['title', 'verse', 'reading', 'activity', 'avoid'] as const) {
    const texts = signs.map((sign) => sign[key].trim());
    expect(texts.every(Boolean)).toBe(true);
    expect(new Set(texts).size).toBe(fortuneCount);
  }
});

it('每种起签都能遍历整轮，跳过日期不改变顺序，闰日照常计数', () => {
  const random = vi.fn(() => 0);
  for (let index = 0; index < fortuneCount; index++) {
    const first = drawFortune('2028-02-28', null, () => (index + 0.5) / fortuneCount);
    expect(first.index).toBe(index);
    const cycle = new Set<number>();
    let last = first;
    for (let i = 0; i < fortuneCount; i++) {
      const day = dayKey(new Date(2028, 1, 28 + i));
      last = drawFortune(day, last, random);
      cycle.add(last.index);
      expect(last.index).toBe((index + i * 17) % fortuneCount);
    }
    expect(cycle.size).toBe(fortuneCount);
    const end = dayKey(new Date(2028, 1, 28 + fortuneCount));
    expect(drawFortune(end, first, random).index).toBe(index);
  }
  expect(random).not.toHaveBeenCalled();
});

it('按本机日历换日，向前调时仍得到有效签号', () => {
  expect(dayKey(new Date(2028, 1, 29, 23, 59))).toBe('2028-02-29');
  expect(drawFortune('2028-02-28', { day: '2028-03-01', index: 0 }, Math.random).index).toBe(26);
});
