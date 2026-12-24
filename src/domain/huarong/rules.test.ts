import { describe, expect, it } from 'vitest';
import { startRound, slide, undo, levels } from './game';
import { escaped, legalMoves, solve, pieces, type Board } from './rules';

function solution(board: Board) {
  const search = solve(board);
  let step = search.next();
  while (!step.done) step = search.next();
  return step.value;
}

describe('华容道', () => {
  it('深海迷宫开局只有四枚贝壳各有一种走法，不能越界、穿越或跳格', () => {
    const round = startRound('classic');
    expect(legalMoves(round.board)).toEqual([
      { piece: 6, direction: 4 },
      { piece: 7, direction: 4 },
      { piece: 8, direction: 1 },
      { piece: 9, direction: -1 },
    ]);
    expect(slide(round, { piece: 0, direction: 4 })).toBe(round);
    expect(slide(round, { piece: 8, direction: -1 })).toBe(round);
    expect(slide(round, { piece: 8, direction: 4 })).toBe(round);
    expect(undo(round)).toBe(round);
  });
  it.each(levels)('$name 可以逐格走出并撤回', ({ id }) => {
    const initial = startRound(id);
    const path = solution(initial.board);
    expect(path).toHaveLength({ easy: 12, medium: 36, classic: 116 }[id]);
    let round = initial;
    for (const move of path) {
      const next = slide(round, move);
      expect(next).not.toBe(round);
      const cells = new Set<number>();
      next.board.forEach((cell, i) => {
        const piece = pieces[i]!;
        expect((cell % 4) + piece.width).toBeLessThanOrEqual(4);
        for (let x = 0; x < piece.width; x++)
          for (let y = 0; y < piece.height; y++) cells.add(cell + x + 4 * y);
      });
      expect(cells.size).toBe(18);
      expect(Math.min(...cells)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...cells)).toBeLessThan(20);
      round = next;
    }
    expect(escaped(round.board)).toBe(true);
    expect(round.best).toBe(path.length);
    expect(legalMoves(round.board)).toEqual([]);
    expect(solution(round.board)).toEqual([]);
    for (let i = 0; i < path.length; i++) round = undo(round);
    expect(round).toEqual({ ...initial, best: path.length });
  });
  it('绕路后从当前位置找出路并保留更好的记录', () => {
    const round = slide(startRound('easy', 12), { piece: 7, direction: 1 });
    const back = slide(round, { piece: 7, direction: -1 });
    const won = solution(back.board).reduce(slide, back);
    expect(won.best).toBe(12);
    expect(won.moves).toHaveLength(14);
  });
});
