import {
  completeRun,
  suit,
  undoLimit,
  type Board,
  type SolitaireSave,
  type SolitaireStorage,
} from '@/domain/solitaire';

const key = 'fish-island:solitaire';

function validBoard(value: unknown): value is Board {
  if (!value || typeof value !== 'object') return false;
  const { difficulty, columns, completed, stock, moves } = value as Partial<Board>;
  if (difficulty !== 1 && difficulty !== 2 && difficulty !== 4) return false;
  if (
    moves === undefined ||
    !Number.isSafeInteger(moves) ||
    moves < 0 ||
    !Array.isArray(columns) ||
    columns.length !== 10 ||
    !Array.isArray(stock) ||
    stock.length > 50 ||
    stock.length % 10 !== 0 ||
    !Array.isArray(completed) ||
    completed.length > 8
  )
    return false;
  const remaining = Array<number>(difficulty * 13).fill(8 / difficulty);
  for (const kind of completed) {
    if (!Number.isInteger(kind) || kind < 0 || kind >= difficulty) return false;
    for (let i = 0; i < 13; i++) remaining[kind * 13 + i]!--;
  }
  const ids = [...stock];
  for (const pile of columns) {
    if (
      !pile ||
      !Array.isArray(pile.cards) ||
      pile.cards.length > 104 ||
      !Number.isInteger(pile.hidden) ||
      pile.hidden < 0 ||
      pile.hidden > Math.max(0, pile.cards.length - 1) ||
      pile.hidden > 5
    )
      return false;
    ids.push(...pile.cards);
  }
  if (new Set(ids).size !== ids.length) return false;
  for (const id of ids) {
    if (!Number.isInteger(id) || id < 0 || id >= 104) return false;
    remaining[suit(id, difficulty) * 13 + (id % 13)]!--;
  }
  return (
    remaining.every((count) => count === 0) &&
    columns.every((pile) => !completeRun(pile, difficulty))
  );
}

function validSave(value: unknown): value is SolitaireSave {
  if (!value || typeof value !== 'object') return false;
  const { version, board, history } = value as Partial<SolitaireSave>;
  return (
    version === 1 &&
    validBoard(board) &&
    Array.isArray(history) &&
    history.length <= undoLimit &&
    history.every(
      (item, i) =>
        validBoard(item) &&
        item.difficulty === board.difficulty &&
        item.moves === board.moves - history.length + i,
    )
  );
}

export function createSolitaireStorage(
  getStorage: () => Pick<Storage, 'getItem' | 'setItem'>,
): SolitaireStorage {
  return {
    load() {
      const raw = getStorage().getItem(key);
      if (raw === null) return null;
      const value: unknown = JSON.parse(raw);
      if (!validSave(value)) throw new Error('Invalid solitaire save');
      return value;
    },
    save(value) {
      getStorage().setItem(key, JSON.stringify(value));
    },
  };
}
