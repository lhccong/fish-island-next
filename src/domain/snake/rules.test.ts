import { describe, expect, it } from 'vitest';
import { advance, heading, newGame, score, size, stepDelay, type Game } from './index';

const running: Game = { ...newGame(), phase: 'running' };

describe('贪吃蛇', () => {
  it('忽略反向输入，前进一格并移除尾巴', () => {
    const next = advance(running, 'left', 0);
    expect(heading(next)).toBe('right');
    expect(next.body).toEqual([running.body[0]! + 1, ...running.body.slice(0, -1)]);
    expect(score(next)).toBe(0);
  });
  it('吃苹果后只在空格刷新，增长并保留较高纪录', () => {
    const game = { ...running, best: 30, apple: running.body[0]! + 1 };
    for (const random of [0, 0.5, 0.9999]) {
      const next = advance(game, undefined, random);
      expect(next.body).toEqual([game.apple, ...game.body]);
      expect(next.body).not.toContain(next.apple);
      expect(score(next)).toBe(10);
      expect(next.best).toBe(30);
    }
  });
  it('允许走进移开的尾格，触碰其余蛇身结束', () => {
    const loop = [0, 1, 1 + size, size];
    expect(advance({ ...running, body: loop }, 'down', 0).phase).toBe('running');
    expect(advance({ ...running, body: [...loop, size * 2] }, 'down', 0).phase).toBe('self');
  });
  it('上下边界和行末不会穿墙，结束后不再移动', () => {
    for (const body of [
      [0, 1],
      [size - 1, size - 2],
      [0, size],
      [size * size - 1, size * size - 1 - size],
    ]) {
      const end = advance({ ...running, body }, undefined, 0);
      expect(end.phase).toBe('wall');
      expect(advance(end, 'up', 0)).toBe(end);
    }
  });
  it('填满棋盘时结束并更新最高分，速度有上限', () => {
    const path = Array.from({ length: size * size }, (_, i) =>
      Math.floor(i / size) % 2 ? i + size - 1 - 2 * (i % size) : i,
    );
    const end = advance({ ...running, body: path.slice(1), apple: 0 }, undefined, 0);
    expect(end).toMatchObject({ phase: 'won', apple: null, body: path, best: score(end) });
    expect(stepDelay(end)).toBe(90);
    expect(stepDelay(end)).toBeLessThan(stepDelay(running));
  });
});
