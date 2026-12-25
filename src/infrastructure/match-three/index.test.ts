import { expect, it } from 'vitest';
import { hint, play, start } from '@/domain/match-three';
import { createMatchStorage } from './index';

it('空档、稳定终局读回及非法存档', () => {
  let raw: string | null = null;
  const storage = createMatchStorage(() => ({
    getItem: () => raw,
    setItem: (_, value) => {
      raw = value;
    },
  }));
  expect(storage.load()).toBeNull();
  const opening = start();
  const { from, to } = hint(opening.board)!;
  const { game } = play(opening, from, to)!;
  storage.save(game);
  expect(storage.load()).toEqual(game);
  for (const invalid of [
    { moves: -1 },
    { moves: 13 },
    { board: [0] },
    { best: -1 },
    { score: 1 },
    { level: 0 },
    { board: Array(36).fill(0) },
  ]) {
    raw = JSON.stringify({ ...game, ...invalid });
    expect(() => storage.load()).toThrow();
  }
  raw = '{';
  expect(() => storage.load()).toThrow();
});
