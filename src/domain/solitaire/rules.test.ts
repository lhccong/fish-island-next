import { describe, expect, it } from 'vitest';
import { canDeal, canMove, canPick, deal, hints, move, newBoard, suit, type Board } from './rules';

const column = (cards: number[], hidden = 0) => ({ cards, hidden });
const from = { column: 0, index: 1 };
const run = Array.from({ length: 13 }, (_, i) => 12 - i);

describe('摸鱼纸牌', () => {
  it.each([1, 2, 4] as const)('洗出 %i 种花色，发十列和五轮余牌', (difficulty) => {
    let board = newBoard(difficulty);
    expect(board.columns.map((c) => c.hidden)).toEqual([5, 5, 5, 5, 4, 4, 4, 4, 4, 4]);
    expect(board.columns.every((c) => c.hidden + 1 === c.cards.length)).toBe(true);
    const ids = [...board.columns.flatMap((p) => p.cards), ...board.stock];
    expect(new Set(ids).size).toBe(104);
    for (let i = 0; i < difficulty; i++) {
      expect(ids.filter((id) => suit(id, difficulty) === i)).toHaveLength(104 / difficulty);
    }
    for (let i = 0; i < 5; i++) {
      const before = board;
      board = deal(before);
      expect(board.columns.map((p) => p.cards.at(-1))).toEqual(before.stock.slice(0, 10));
      expect(board.moves).toBe(i + 1);
    }
    expect(deal(board)).toBe(board);
  });

  it('只能移动同花顺，落牌不限花色，翻明原列且不能带空列发牌', () => {
    const board: Board = {
      ...newBoard(2),
      columns: [column([8, 5, 4, 3], 1), column([19]), column([7]), column([])],
    };
    expect(canPick(board, { ...from, index: 0 })).toBe(false);
    expect(canMove(board, from, 1)).toBe(true);
    expect(move(board, from, 2)).toBe(board);
    expect(move(board, from, 0)).toBe(board);
    expect(canMove(board, from, 3)).toBe(true);
    const next = move(board, from, 1);
    expect(next.columns[0]).toEqual(column([8]));
    expect(next.columns[1]).toEqual(column([19, 5, 4, 3]));
    expect(canPick(next, { column: 1, index: 0 })).toBe(false);
    expect(canPick(next, { column: 1, index: 1 })).toBe(true);
    expect(canDeal(next)).toBe(false);
    expect(deal(next)).toBe(next);
    expect(board.columns[0]!.hidden).toBe(1);
  });

  it('发牌同时收走两组并翻牌，混合花色不收组', () => {
    const board: Board = {
      ...newBoard(4),
      stock: [0, 13, 39, 70, 71, 72, 73, 74, 75, 76],
      columns: [
        column([80, ...run.slice(0, -1)], 1),
        column(run.slice(0, -1).map((v) => v + 13)),
        column(run.slice(0, -1).map((v) => v + 26)),
        ...Array.from({ length: 7 }, (_, i) => column([60 + i])),
      ],
    };
    const next = deal(board);
    expect(next.completed).toEqual([0, 1]);
    expect(next.columns[0]).toEqual(column([80]));
    expect(next.columns[1]).toEqual(column([]));
    expect(next.columns[2]!.cards).toHaveLength(13);
  });

  it('优先提示整串连接，完成最后一组', () => {
    const board: Board = {
      ...newBoard(1),
      completed: Array(7).fill(0),
      stock: [],
      columns: [
        column(run.slice(6)),
        column(run.slice(0, 6)),
        ...Array.from({ length: 8 }, () => column([])),
      ],
    };
    const suggestion = hints(board)[0]!;
    expect(suggestion).toMatchObject({ from: { column: 0, index: 0 }, to: 1 });
    const win = move(board, suggestion.from, suggestion.to);
    expect(win.completed).toHaveLength(8);
    expect(hints(win)).toEqual([]);
  });
});
