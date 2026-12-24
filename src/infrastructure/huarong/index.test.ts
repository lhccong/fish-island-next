import { expect, it } from 'vitest';
import { newGame, slide } from '@/domain/huarong';
import { createHuarongStorage } from './index';

it('按关卡重放有效走法，拒绝越界、未知关卡与损坏存档', () => {
  let data: string | null = null;
  const storage = createHuarongStorage(() => ({
    getItem: () => data,
    setItem: (_, value) => {
      data = value;
    },
  }));
  expect(storage.load()).toBeNull();
  const game = newGame();
  game.rounds.classic = slide(game.rounds.classic, { piece: 8, direction: 1 });
  game.level = 'easy';
  game.rounds.easy = slide(game.rounds.easy, { piece: 7, direction: 1 });
  storage.save(game);
  expect(storage.load()).toEqual(game);
  const saved = String(data);
  for (data of [
    '{',
    '{}',
    saved.replace('"easy"', '"other"'),
    saved.replace('"piece":8', '"piece":0'),
    saved.replace('"best":null', '"best":-1'),
    saved.replace('"direction":1', '"direction":2'),
  ]) {
    expect(() => storage.load()).toThrow();
  }
});
