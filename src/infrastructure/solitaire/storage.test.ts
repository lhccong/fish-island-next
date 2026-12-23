import { expect, it } from 'vitest';
import { deal, newBoard, type SolitaireSave } from '@/domain/solitaire';
import { createSolitaireStorage } from './index';

it('读取完整存档，拒绝重复牌、花色缺失、非法暗牌、步数和错误版本', () => {
  let raw: string | null = null;
  const storage = createSolitaireStorage(() => ({
    getItem: () => raw,
    setItem: (_, value) => {
      raw = value;
    },
  }));
  const first = newBoard(4);
  const board = deal(first);
  const save: SolitaireSave = { version: 1, history: [first], board };
  expect(storage.load()).toBeNull();
  storage.save(save);
  expect(storage.load()).toEqual(save);
  for (const bad of [
    { ...save, version: 0 },
    { ...save, history: [board] },
    { ...save, board: { ...board, stock: [...board.stock.slice(1), board.stock[1]] } },
    { ...save, board: { ...board, columns: board.columns.map((c) => ({ ...c, hidden: 6 })) } },
    { ...save, board: { ...board, completed: [1] } },
    { ...save, board: { ...board, stock: board.stock.slice(10) } },
  ]) {
    raw = JSON.stringify(bad);
    expect(() => storage.load()).toThrow();
  }
});
