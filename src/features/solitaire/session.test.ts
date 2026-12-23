import { expect, it, vi } from 'vitest';
import { newBoard, type SolitaireSave } from '@/domain/solitaire';
import { createSolitaireSession } from './session';

it('存储异常时保留牌局，重试后可跨会话撤销发牌', () => {
  let saved: SolitaireSave | null = null;
  const storage = {
    load: () => saved,
    save: vi.fn((save: SolitaireSave) => {
      saved = save;
    }),
  };
  const session = createSolitaireSession(storage);
  const initial = session.getSnapshot().save.board;
  storage.save.mockImplementationOnce(() => {
    throw Error();
  });
  session.deal();
  expect(session.getSnapshot().error).toBe('save');
  session.retry();
  expect(session.getSnapshot().error).toBeNull();
  const next = createSolitaireSession(storage);
  expect(next.getSnapshot().save.board.moves).toBe(1);
  next.undo();
  expect(next.getSnapshot().save.board).toEqual(initial);
  next.restart(4);
  expect(next.getSnapshot().save.history).toHaveLength(0);
  expect(next.getSnapshot().save.board.difficulty).toBe(4);
});

it('提示和取消选牌不写入存档，撤销能恢复收组之前的牌', () => {
  const board = {
    ...newBoard(1),
    completed: Array(7).fill(0),
    stock: [],
    columns: [
      { cards: [0], hidden: 0 },
      { cards: Array.from({ length: 12 }, (_, i) => 12 - i), hidden: 0 },
      ...Array.from({ length: 8 }, () => ({ cards: [], hidden: 0 })),
    ],
  };
  const save = vi.fn();
  const session = createSolitaireSession({
    load: () => ({ version: 1, history: [], board }),
    save,
  });
  session.hint();
  expect(session.getSnapshot().target).toBe(1);
  session.click(0, 0);
  expect(session.getSnapshot().picked).toBeNull();
  expect(save).not.toHaveBeenCalled();
  session.click(0, 0);
  session.click(1, 11);
  expect(session.getSnapshot().save.board.completed).toHaveLength(8);
  session.undo();
  expect(session.getSnapshot().save.board).toEqual(board);
});
