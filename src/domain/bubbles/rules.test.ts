import { describe, expect, it } from 'vitest';
import { anchored, levelCount, shoot, start, status, swap, type Game } from './rules';
import { center, neighbors, trace, validCell } from './geometry';

const fixed = () => 0;
describe('海底泡泡龙', () => {
  it('每关起始泡泡都有支撑，左右极限及中间角度均能吸附', () => {
    for (let level = 1; level <= levelCount; level++) {
      const game = start(level);
      expect(anchored(game).size).toBe(game.balls.length);
      expect(game.balls.every((b) => validCell(b.id, false))).toBe(true);
      for (let degrees = -68; degrees <= 68; degrees += 2) {
        const target = trace(game, degrees)!;
        expect(game.balls.some((b) => b.id === target.id)).toBe(false);
        expect(shoot(game, degrees, fixed)?.path).toEqual(target.path);
      }
    }
  });
  it('反弹后到达顶边，侧壁夹角对称', () => {
    const path = trace({ balls: [], shifted: false }, 45)!.path;
    expect(path[1]!.x).toBeCloseTo(380);
    expect(path[1]!.y).toBeCloseTo(290);
    expect(path[2]!.x).toBeCloseTo(110);
    expect(path[2]!.y).toBeCloseTo(20);
  });
  it('交错行只连接六个实际邻居，不跨侧壁', () => {
    expect(neighbors(10, false)).toEqual([0, 1, 11, 20, 21]);
    expect(neighbors(14, true)).toEqual([3, 4, 13, 15, 23, 24]);
    expect(neighbors(9, false)).toEqual([8, 18]);
  });
  it('消除同色后悬空泡泡双倍计分，清空后停止操作', () => {
    const game: Game = {
      ...start(),
      balls: [
        { id: 4, color: 'rose' },
        { id: 5, color: 'rose' },
        { id: 13, color: 'blue' },
      ],
    };
    const turn = shoot(game, 0, fixed)!;
    expect(turn.popped).toHaveLength(3);
    expect(turn.fallen).toEqual([{ id: 13, color: 'blue' }]);
    expect(turn.game.score).toBe(50);
    expect(turn.game.best).toBe(50);
    expect(status(turn.game)).toBe('cleared');
    expect(shoot(turn.game, 0, fixed)).toBeNull();
    expect(swap(turn.game)).toBe(turn.game);
  });
  it('换球不计发射，五次未消除后紧贴原列下移', () => {
    const game = swap({ ...start(), misses: 4, shots: 4 });
    expect(game.shots).toBe(4);
    expect(game.current).toBe('gold');
    const turn = shoot(game, 0, fixed)!;
    expect(turn.game.shifted).toBe(true);
    expect(turn.game.misses).toBe(0);
    expect(turn.game.balls).toHaveLength(game.balls.length + 10);
    expect(center(10, true).x).toBe(center(0, false).x);
    expect(anchored(turn.game).size).toBe(turn.game.balls.length);
  });
  it('触线即结束，不再发射', () => {
    const game: Game = {
      ...start(),
      balls: Array.from({ length: 11 }, (_, row) => ({ id: row * 10 + 4, color: 'blue' })),
    };
    const turn = shoot(game, 0, fixed)!;
    expect(status(turn.game)).toBe('lost');
    expect(shoot(turn.game, 0, fixed)).toBeNull();
  });
  it('只补充仍在棋盘中的颜色', () => {
    const game: Game = {
      ...start(),
      next: 'rose',
      balls: [
        { id: 0, color: 'gold' },
        { id: 4, color: 'rose' },
        { id: 5, color: 'rose' },
      ],
    };
    expect(shoot(game, 0, fixed)?.game).toMatchObject({ current: 'gold', next: 'gold' });
  });
});
