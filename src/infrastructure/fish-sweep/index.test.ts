import { expect, it } from 'vitest';
import { blankRounds, play, waters, type Save } from '@/domain/fish-sweep';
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
  const shoal = play(blankRounds().shoal, waters[0], 40, 'scan', 123, () => 0);
  const classic = { ...blankRounds(), shoal };
  raw = JSON.stringify({ selected: 'shoal', rounds: classic });
  expect(store.load()).toEqual({
    selected: 'shoal',
    mode: 'classic',
    rounds: { classic, noGuess: blankRounds() },
  });
  const reef = play(blankRounds().reef, waters[1], 5, 'scan', 124, () => 0.99, 'noGuess');
  const data: Save = {
    selected: 'reef',
    mode: 'noGuess',
    rounds: { classic, noGuess: { ...blankRounds(), reef } },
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
    raw = JSON.stringify({
      ...data,
      rounds: { ...data.rounds, classic: { ...classic, shoal: { ...shoal, ...change } } },
    });
    expect(() => store.load()).toThrow();
  }
  raw = JSON.stringify({ ...data, selected: 'other' });
  expect(() => store.load()).toThrow();
  raw = JSON.stringify({ ...data, mode: 'other' });
  expect(() => store.load()).toThrow();
  const stuck = play(blankRounds().shoal, waters[0], 0, 'scan', 1, () => 0.47);
  raw = JSON.stringify({
    ...data,
    rounds: { classic, noGuess: { ...blankRounds(), shoal: stuck } },
  });
  expect(() => store.load()).toThrow();
});
