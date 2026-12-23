import {
  canMove,
  canPick,
  deal,
  hints,
  move,
  newBoard,
  undoLimit,
  type Board,
  type Difficulty,
  type Picked,
  type SolitaireSave,
  type SolitaireStorage,
} from '@/domain/solitaire';

export const levels = { 1: '单花色', 2: '双花色', 4: '四花色' } as const;

interface State {
  save: SolitaireSave;
  error: 'load' | 'save' | null;
  picked: Picked | null;
  target: number | null;
  message: string;
}
function fresh(difficulty: Difficulty): SolitaireSave {
  return { version: 1, board: newBoard(difficulty), history: [] };
}
const idle = { picked: null, target: null, message: '' };

export function createSolitaireSession(storage: SolitaireStorage) {
  const listeners = new Set<() => void>();
  function restore(): State {
    try {
      const saved = storage.load();
      if (saved) return { save: saved, error: null, ...idle };
    } catch {
      return { save: fresh(1), error: 'load', ...idle };
    }
    return persist(fresh(1));
  }
  function persist(save: SolitaireSave): State {
    try {
      storage.save(save);
      return { save, error: null, ...idle };
    } catch {
      return { save, error: 'save', ...idle };
    }
  }
  let state = restore();
  function update(next: Partial<State>) {
    state = { ...state, ...next };
    listeners.forEach((listener) => listener());
  }
  function commit(board: Board) {
    const { save } = state;
    if (board === save.board) return;
    const count = board.completed.length - save.board.completed.length;
    update({
      ...persist({ ...save, board, history: [...save.history, save.board].slice(-undoLimit) }),
      message: count ? `收齐了 ${count} 组鱼群！` : '',
    });
  }
  function select(from: Picked) {
    if (!canPick(state.save.board, from)) {
      update({ ...idle, message: '只能一起移动同种、点数连续递减的鱼。' });
      return;
    }
    const board = state.save.board;
    const movable = board.columns.some((_, to) => canMove(board, from, to));
    update({
      ...idle,
      picked: from,
      message: movable ? '' : '这张牌暂时无处可放，换一张试试。',
    });
  }
  function drop(from: Picked, to: number) {
    const next = move(state.save.board, from, to);
    if (next === state.save.board)
      update({ ...idle, message: '请放到点数大 1 的牌下，或移到空列。' });
    else commit(next);
  }
  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    retry() {
      update(state.error === 'load' ? restore() : persist(state.save));
    },
    restart(difficulty: Difficulty) {
      update(persist(fresh(difficulty)));
    },
    deal() {
      commit(deal(state.save.board));
    },
    undo() {
      const { history } = state.save;
      const board = history.at(-1);
      if (board) update(persist({ ...state.save, board, history: history.slice(0, -1) }));
    },
    cancel() {
      update(idle);
    },
    select,
    drop,
    click(column: number, index: number) {
      const {
        picked,
        save: { board },
      } = state;
      if (picked && picked.column === column && picked.index === index) update(idle);
      else if (picked && canMove(board, picked, column)) drop(picked, column);
      else if (index >= 0) select({ column, index });
      else update({ ...idle, message: '先选一张牌或一串牌，再点空列。' });
    },
    hint() {
      const {
        picked,
        target,
        save: { board },
      } = state;
      const options = hints(board);
      const last = options.findIndex(
        ({ from, to }) =>
          from.column === picked?.column && from.index === picked.index && to === target,
      );
      const choice = options[(last + 1) % options.length];
      if (choice)
        update({
          picked: choice.from,
          target: choice.to,
          message: `第 ${choice.from.column + 1} 列 → 第 ${choice.to + 1} 列，点虚线框落牌`,
        });
      else
        update({
          ...idle,
          message: board.stock.length
            ? '暂时没有合适的移动，试试发牌。'
            : '没有可用的移动，试试撤销或开新局。',
        });
    },
  };
}

export type SolitaireSession = ReturnType<typeof createSolitaireSession>;
