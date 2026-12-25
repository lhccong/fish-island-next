import { expect, it } from 'vitest';
import { newGame } from '@/domain/snake';
import { createSnakeStorage } from './index';

it('恢复运行中的棋局时暂停，拒绝不连续、重叠及不合法存档', () => {
  let raw: string | null = null;
  const storage = createSnakeStorage(() => ({
    getItem: () => raw,
    setItem: (_, value) => {
      raw = value;
    },
  }));
  expect(storage.load()).toBeNull();
  const game = newGame(50);
  storage.save({ ...game, phase: 'running' });
  expect(storage.load()).toEqual({ ...game, phase: 'paused' });
  for (const invalid of [
    { apple: game.body[0] },
    { body: [0, 1, 2, 3, 4, 5, 0] },
    { body: [13, 14, 15, 16, 17, 18, 19] },
    { best: -10 },
    { phase: 'won' },
    { phase: 'running' },
  ]) {
    raw = JSON.stringify({ ...game, phase: 'paused', ...invalid });
    expect(() => storage.load()).toThrow();
  }
});
