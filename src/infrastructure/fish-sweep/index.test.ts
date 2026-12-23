import { expect, it } from 'vitest';
import { blankRound, play, waters, type Save } from '@/domain/fish-sweep';
import { createFishSweepStorage } from './index';

it('校验海域、位置、胜负与时间，保留三片海域的独立进度', () => {
  let raw: string | null = null;
  const store = createFishSweepStorage(() => ({
    getItem: () => raw,
    setItem: (_, value) => {
      raw = value;
    },
  }));
  expect(store.load()).toBeNull();
  const shoal = play(blankRound(), waters[0], 40, 'scan', 123, () => 0);
  const data: Save = {
    selected: 'shoal',
    rounds: { shoal, reef: blankRound(), ocean: blankRound() },
  };
  store.save(data);
  expect(store.load()).toEqual(data);
  for (const change of [
    { fish: [0, 0, 1, 2, 3, 4, 5] },
    { opened: [49] },
    { buoys: [40] },
    { ended: 100 },
    { ended: null },
  ]) {
    raw = JSON.stringify({ ...data, rounds: { ...data.rounds, shoal: { ...shoal, ...change } } });
    expect(() => store.load()).toThrow();
  }
  raw = JSON.stringify({ ...data, selected: 'other' });
  expect(() => store.load()).toThrow();
});
