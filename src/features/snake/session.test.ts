import { expect, it, vi } from 'vitest';
import { heading, score } from '@/domain/snake';
import { createSnakeSession } from './session';

it('快速输入每步只走一次，禁止掉头并清空暂停前的待转方向', () => {
  const save = vi.fn();
  const session = createSnakeSession({ load: () => null, save });
  const game = () => session.store.getState().game;
  session.turn('left');
  expect(game().phase).toBe('ready');
  session.turn('up');
  session.turn('down');
  session.turn('left');
  session.tick();
  expect(heading(game())).toBe('up');
  session.tick();
  expect(heading(game())).toBe('left');
  expect(save).not.toHaveBeenCalled();
  session.turn('up');
  session.pause();
  const paused = game();
  session.tick();
  expect(game()).toBe(paused);
  expect(save).toHaveBeenCalledOnce();
  session.toggle();
  session.tick();
  expect(heading(game())).toBe('left');
});
it('吃到苹果时存档，保存失败可重试，重玩保留纪录', () => {
  const save = vi.fn().mockImplementationOnce(() => {
    throw new Error();
  });
  const session = createSnakeSession({ load: () => null, save });
  session.toggle();
  for (let i = 0; i < 5; i++) session.tick();
  const state = session.store.getState();
  expect(score(state.game)).toBe(10);
  expect(state.error).toBe('save');
  session.retry();
  expect(session.store.getState().error).toBeNull();
  expect(save).toHaveBeenLastCalledWith(state.game);
  for (let i = 0; i < 6; i++) session.tick();
  const end = session.store.getState().game;
  expect(end.phase).toBe('wall');
  session.toggle();
  expect(session.store.getState().game.best).toBe(end.best);
  expect(score(session.store.getState().game)).toBe(0);
});
