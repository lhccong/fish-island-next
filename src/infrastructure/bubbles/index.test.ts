import { expect, it } from 'vitest';
import { start, shoot } from '@/domain/bubbles';
import { createBubbleStorage } from './index';

it('无记录时开新局，恢复发射后的完整进度，拒绝损坏、重叠及悬空泡泡', () => {
  let value: string | null = null;
  const storage = createBubbleStorage(() => ({
    getItem: () => value,
    setItem: (_, data) => {
      value = data;
    },
  }));
  expect(storage.load()).toBeNull();
  const game = shoot(start(), 0, () => 0)!.game;
  storage.save(game);
  expect(storage.load()).toEqual(game);
  for (const changes of [
    { level: 0 },
    { current: 'other' },
    { best: -1 },
    { balls: [...game.balls, game.balls[0]] },
    { balls: [...game.balls, { id: 98, color: 'blue' }] },
    { balls: [{ id: 19, color: 'blue' }] },
  ]) {
    value = JSON.stringify({ ...game, ...changes });
    expect(() => storage.load()).toThrow();
  }
});
