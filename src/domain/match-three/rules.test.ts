import { describe, expect, it } from 'vitest';
import {
  adjacent,
  hint,
  isPlayableBoard,
  matches,
  moveLimit,
  outcome,
  play,
  refill,
  start,
  target,
} from './rules';

function generator(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
const pattern = Array.from({ length: 36 }, (_, i) => ((i % 6) + Math.floor(i / 6)) % 5);

describe('海岛消消乐', () => {
  it('拒绝边缘跨行、越界、对角和无消除的交换', () => {
    for (const [a, b] of [
      [5, 6],
      [-1, 0],
      [35, 36],
      [0, 7],
      [3, 3],
    ] as const)
      expect(adjacent(a, b)).toBe(false);
    const game = start(1, 0, generator(1));
    const before = [...game.board];
    expect(play(game, 0, 1)).toBeNull();
    expect(play(game, 1, 2)).toBeNull();
    expect(game.board).toEqual(before);
    expect(game.moves).toBe(moveLimit);
  });
  it('横竖相交只计一次，四连清整线，五连清同类', () => {
    const cross = pattern.slice();
    for (const cell of [8, 13, 14, 15, 20]) cross[cell] = 4;
    expect(matches(cross).cleared).toEqual(new Set([8, 13, 14, 15, 20]));
    const four = pattern.slice();
    for (const cell of [0, 6, 12, 18]) four[cell] = 0;
    expect(matches(four).cleared).toEqual(new Set([0, 6, 12, 18, 24, 30]));
    const five = pattern.slice();
    five.fill(3, 0, 5);
    expect(matches(five).cleared).toEqual(new Set(five.flatMap((k, i) => (k === 3 ? [i] : []))));
  });
  it('按列下落，保留次序和距离', () => {
    const { board, falls } = refill(pattern, new Set([6, 24]), () => 0.9);
    expect([0, 6, 12, 18, 24, 30].map((i) => board[i])).toEqual([4, 4, 0, 2, 3, 0]);
    expect([0, 6, 12, 18, 24, 30].map((i) => falls[i])).toEqual([2, 2, 2, 1, 1, 0]);
  });
  it('三轮连消逐轮加倍且只用一步，最后一步达标优先通关', () => {
    const random = generator(1);
    const game = { ...start(1, 0, random), moves: 1, score: 330, best: 330 };
    const turn = play(game, 6, 7, random)!;
    expect(turn.waves.map((w) => w.points)).toEqual([60, 60, 90]);
    expect(turn.game).toMatchObject({ score: 540, moves: 0, best: 540 });
    expect(outcome(turn.game)).toBe('won');
    expect(play(turn.game, 6, 7)).toBeNull();
    const lost = { ...turn.game, score: target(1) - 10 };
    expect(outcome(lost)).toBe('lost');
    expect(play(lost, 6, 7)).toBeNull();
  });
  it('无解时自动换盘，不多扣步数', () => {
    const random = generator(1054194043);
    const turn = play(start(1, 0, random), 0, 6, random)!;
    expect(hint(turn.waves.at(-1)!.board)).toBeUndefined();
    expect(turn.shuffled).toBe(true);
    expect(isPlayableBoard(turn.game.board)).toBe(true);
    expect(turn.game.moves).toBe(moveLimit - 1);
  });
  it('始终生成稳定且有解的棋盘，连续提示直到结束', () => {
    const random = generator(1000);
    for (let level = 1; level <= 20; level++) {
      let game = start(level, 0, random);
      while (outcome(game) === 'playing') {
        expect(isPlayableBoard(game.board)).toBe(true);
        const { from, to } = hint(game.board)!;
        game = play(game, from, to, random)!.game;
      }
    }
    expect(isPlayableBoard(pattern)).toBe(false);
  });
});
