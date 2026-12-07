import { describe, expect, it, vi } from 'vitest';
import { boardSize, moveRound, roundStatus, startRound, type Direction, type Round } from '.';

const round = (...values: number[]): Round => ({
  board: Array.from({ length: boardSize ** 2 }, (_, index) => values[index] ?? 0),
  score: 0,
  moves: 0,
  goalAcknowledged: false,
});

describe('2048 rules', () => {
  it('starts with two distinct tiles and preserves the old spawn distribution', () => {
    const random = vi
      .fn<() => number>()
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.899)
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.9);
    expect(startRound(random)).toEqual(round(2, 4));
    expect(boardSize).toBe(5);
  });

  it.each<[Direction, number[], number[], number[]]>([
    ['left', [0, 1, 2, 3, 4], [0, 1, 2], [4, 4, 2]],
    ['right', [0, 1, 2, 3, 4], [2, 3, 4], [2, 4, 4]],
    ['up', [0, 5, 10, 15, 20], [0, 5, 10], [4, 4, 2]],
    ['down', [0, 5, 10, 15, 20], [10, 15, 20], [2, 4, 4]],
  ])('merges each tile once toward %s', (direction, indexes, targets, values) => {
    const initial = round(
      ...Array.from({ length: boardSize ** 2 }, (_, index) => (indexes.includes(index) ? 2 : 0)),
    );
    const result = moveRound(initial, direction, () => 0)!;
    expect(targets.map((index) => result.round.board[index])).toEqual(values);
    const merges = result.motion.arrivals.filter(({ sources }) => sources.length === 2);
    expect(merges.map(({ to }) => to).toSorted((a, b) => a - b)).toEqual(
      targets.filter((_, index) => values[index] === 4),
    );
    const inputOrder =
      direction === 'right' || direction === 'down' ? indexes.toReversed() : indexes;
    expect(merges.flatMap(({ sources }) => sources.map(({ index }) => index))).toEqual(
      inputOrder.slice(0, 4),
    );
    expect(result.round.board.filter(Boolean)).toHaveLength(4);
    expect(result.round.score).toBe(8);
    expect(result.round.moves).toBe(1);
    expect(initial.board.filter(Boolean)).toEqual([2, 2, 2, 2, 2]);
  });

  it('compresses gaps without remerging the result and respects direction for a triple', () => {
    const gapped = moveRound(round(2, 0, 2, 4), 'left', () => 0)!;
    expect(gapped.round.board.slice(0, 2)).toEqual([4, 4]);
    expect(gapped.round.score).toBe(4);
    expect(gapped.motion).toEqual({
      spawned: 2,
      arrivals: [
        {
          to: 0,
          sources: [
            { index: 0, value: 2 },
            { index: 2, value: 2 },
          ],
        },
        { to: 1, sources: [{ index: 3, value: 4 }] },
      ],
    });
    expect(moveRound(round(2, 2, 2), 'right', () => 0)!.round.board.slice(3, 5)).toEqual([2, 4]);
  });

  it('skips randomness, scoring and turn advancement on an invalid move', () => {
    const random = vi.fn(() => 0);
    expect(moveRound(round(2, 4), 'left', random)).toBeNull();
    expect(random).not.toHaveBeenCalled();
  });

  it('recognizes a blocked full board without treating row boundaries as neighbors', () => {
    const values: number[] = Array.from({ length: 25 }, (_, index) => (index % 2 === 0 ? 2 : 4));
    const blocked = round(...values.with(4, 8).with(5, 8));
    expect(roundStatus(blocked)).toBe('over');
    expect(moveRound(blocked, 'right', () => 0)).toBeNull();
    expect(roundStatus({ ...blocked, board: blocked.board.with(24, 4) })).toBe('playing');
  });

  it('pauses on reaching 2048 and supports higher tiles after continuing', () => {
    const result = moveRound(round(1024, 1024), 'left', () => 0)!;
    expect(roundStatus(result.round)).toBe('goal');
    expect(moveRound(result.round, 'right', () => 0)).toBeNull();
    expect(roundStatus({ ...result.round, goalAcknowledged: true })).toBe('playing');
    expect(roundStatus({ ...round(4096), goalAcknowledged: true })).toBe('playing');
  });
});
