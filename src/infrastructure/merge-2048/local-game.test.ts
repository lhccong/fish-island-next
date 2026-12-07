import { expect, it } from 'vitest';
import { startRound } from '@/domain/merge-2048';
import { createLocal2048Storage } from '.';

function storageFixture() {
  const values = new Map<string, string>();
  const storage = createLocal2048Storage(() => ({
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  }));
  return { storage, values };
}

it('retains the same-origin legacy best and round-trips the versioned save', () => {
  const { storage, values } = storageFixture();
  values.set('bestScore', '360');
  expect(storage.load()).toEqual({ saved: null, bestScore: 360, notice: null });
  const game = { round: startRound(() => 0), bestScore: 360 };
  expect(storage.save(game)).toBeNull();
  expect(JSON.parse(values.get('fish-island:2048')!)).toMatchObject({ version: 2 });
  expect(storage.load()).toEqual({ saved: game, bestScore: 360, notice: null });
});

it('places every row of the old board in the upper left and preserves progress', () => {
  const { storage, values } = storageFixture();
  const round = {
    board: [2, 4, 0, 8, 16, 0, 32, 0, 0, 64, 0, 0, 128, 0, 256, 2048],
    score: 2560,
    moves: 42,
    goalAcknowledged: true,
  };
  values.set('fish-island:2048', JSON.stringify({ version: 1, bestScore: 3000, round }));
  expect(storage.load()).toEqual({
    saved: {
      round: {
        ...round,
        board: [
          2, 4, 0, 8, 0, 16, 0, 32, 0, 0, 0, 64, 0, 0, 0, 128, 0, 256, 2048, 0, 0, 0, 0, 0, 0,
        ],
      },
      bestScore: 3000,
    },
    bestScore: 0,
    notice: null,
  });
});

it.each([
  '{broken',
  JSON.stringify({ version: 3, bestScore: 43, round: startRound(() => 0) }),
  JSON.stringify({
    version: 2,
    bestScore: 43,
    round: { ...startRound(() => 0), board: new Array(16).fill(2) },
  }),
  JSON.stringify({
    version: 1,
    bestScore: 43,
    round: { ...startRound(() => 0), board: new Array(16).fill(3) },
  }),
])('recovers an invalid save while retaining the legacy high score', (raw) => {
  const { storage, values } = storageFixture();
  values.set('fish-island:2048', raw);
  values.set('bestScore', '42');
  expect(storage.load()).toEqual({ saved: null, bestScore: 42, notice: 'invalid' });
});

it('reports denied storage access on reads and writes', () => {
  const storage = createLocal2048Storage(() => {
    throw new Error('Access denied');
  });
  expect(storage.load()).toEqual({ saved: null, bestScore: 0, notice: 'unavailable' });
  expect(storage.save({ round: startRound(() => 0), bestScore: 0 })).toBe('unavailable');
});
