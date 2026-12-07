import { describe, expect, it } from 'vitest';
import { createBoard, squares, type Piece, type Side } from './board';
import { chooseMove } from './computer';
import { generalAt, inCheck, isLegal, legalTargets, result } from './rules';
import { boardOf, playTurn, turnSide, undoTurns, type LocalRound } from './round';

function position(entries: readonly (readonly [number, Side, Piece['type'], Piece['covered']?])[]) {
  const board: (Piece | null)[] = squares.map(() => null);
  for (const [square, side, type, covered] of entries) {
    board[square] = { side, type, ...(covered ? { covered } : {}) };
  }
  return board;
}

describe('xiangqi rules', () => {
  it('keeps unflipped red first and the standard starting formation', () => {
    const board = createBoard('normal');
    expect(board.filter(Boolean)).toHaveLength(32);
    expect(generalAt(board, 'red')).toBe(85);
    expect(legalTargets(board, 54, 'red', 'normal')).toEqual([45]);
    expect(isLegal(board, { from: 54, to: 45 }, 'black', 'normal')).toBe(false);
  });

  it('keeps standard elephants on their side and advisors in the palace', () => {
    const board = position([
      [85, 'red', 'general'],
      [3, 'black', 'general'],
      [49, 'red', 'elephant'],
      [67, 'red', 'advisor'],
    ]);
    expect(isLegal(board, { from: 49, to: 29 }, 'red', 'normal')).toBe(false);
    expect(isLegal(board, { from: 67, to: 57 }, 'red', 'normal')).toBe(false);
    expect(isLegal(board, { from: 49, to: 29 }, 'red', 'hidden')).toBe(true);
    expect(isLegal(board, { from: 67, to: 57 }, 'red', 'hidden')).toBe(true);
  });

  it('prevents exposing facing generals or leaving a check unanswered', () => {
    const pinned = position([
      [85, 'red', 'general'],
      [4, 'black', 'general'],
      [67, 'red', 'chariot'],
    ]);
    expect(isLegal(pinned, { from: 67, to: 68 }, 'red', 'normal')).toBe(false);
    expect(isLegal(pinned, { from: 67, to: 58 }, 'red', 'normal')).toBe(true);
    const checked = position([
      [85, 'red', 'general'],
      [3, 'black', 'general'],
      [31, 'black', 'chariot'],
      [54, 'red', 'soldier'],
    ]);
    expect(inCheck(checked, 'red', 'normal')).toBe(true);
    expect(isLegal(checked, { from: 54, to: 45 }, 'red', 'normal')).toBe(false);
    expect(chooseMove(checked, 'red', 'normal')).toSatisfy((move: { from: number; to: number }) =>
      isLegal(checked, move, 'red', 'normal'),
    );
  });

  it('honors cannon screens, horse legs and elephant eyes', () => {
    const board = position([
      [85, 'red', 'general'],
      [3, 'black', 'general'],
      [64, 'red', 'cannon'],
      [28, 'black', 'chariot'],
      [46, 'red', 'soldier'],
      [82, 'red', 'horse'],
      [84, 'red', 'elephant'],
      [74, 'red', 'soldier'],
      [73, 'red', 'soldier'],
    ]);
    expect(isLegal(board, { from: 64, to: 28 }, 'red', 'normal')).toBe(true);
    expect(isLegal(board, { from: 64, to: 37 }, 'red', 'normal')).toBe(false);
    expect(isLegal(board, { from: 82, to: 63 }, 'red', 'normal')).toBe(false);
    expect(isLegal(board, { from: 84, to: 64 }, 'red', 'normal')).toBe(false);
  });

  it('distinguishes stalemate from checkmate and finds no AI reply', () => {
    const entries = [
      [85, 'red', 'general'],
      [4, 'black', 'general'],
      [12, 'red', 'chariot'],
      [14, 'red', 'chariot'],
      [67, 'red', 'horse'],
    ] as const;
    expect(result(position(entries), 'black', 'normal')).toEqual({
      winner: 'red',
      reason: 'stalemate',
    });
    const mate = position([...entries, [31, 'red', 'chariot']]);
    expect(result(mate, 'black', 'normal')).toEqual({ winner: 'red', reason: 'mate' });
    expect(chooseMove(mate, 'black', 'normal')).toBeNull();
  });

  it('moves a concealed piece by its original square and reveals at the destination', () => {
    const initial = position([
      [85, 'red', 'general'],
      [3, 'black', 'general'],
      [54, 'red', 'chariot', 'soldier'],
    ]);
    const round = { variant: 'hidden', initial, turns: [] } as const;
    expect(legalTargets(initial, 54, 'red', 'hidden')).toEqual([45]);
    const played = playTurn(round, { from: 54, to: 45 });
    expect(boardOf(played)[45]).toEqual({ side: 'red', type: 'chariot' });
    expect(initial[54]?.covered).toBe('soldier');
  });

  it('undoes the human and reply without removing a computer’s opening as red', () => {
    const round: LocalRound = {
      variant: 'normal',
      mode: 'computer',
      side: 'black',
      initial: createBoard('normal'),
      turns: [],
    };
    const opened = playTurn(round, { from: 54, to: 45 });
    expect(undoTurns(opened)).toBe(opened);
    const played = playTurn(playTurn(opened, { from: 27, to: 36 }), { from: 56, to: 47 });
    expect(undoTurns(played).turns).toEqual(opened.turns);
    expect(turnSide(undoTurns(played))).toBe('black');
  });
});
