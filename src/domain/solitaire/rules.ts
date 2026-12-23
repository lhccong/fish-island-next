export type Difficulty = 1 | 2 | 4;
export interface Column {
  readonly cards: readonly number[];
  readonly hidden: number;
}
export interface Board {
  readonly difficulty: Difficulty;
  readonly columns: readonly Column[];
  readonly stock: readonly number[];
  readonly completed: readonly number[];
  readonly moves: number;
}

export interface Picked {
  column: number;
  index: number;
}

export const rank = (id: number) => (id % 13) + 1;
export const suit = (id: number, difficulty: Difficulty) => Math.floor(id / 13) % difficulty;

export function newBoard(difficulty: Difficulty, random = Math.random): Board {
  const deck = Array.from({ length: 104 }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  const columns = Array.from({ length: 10 }, (_, i) => {
    const hidden = i < 4 ? 5 : 4;
    return { cards: deck.splice(0, hidden + 1), hidden };
  });
  return { difficulty, columns, stock: deck, completed: [], moves: 0 };
}

function follows(a: number, b: number, difficulty: Difficulty) {
  return rank(a) === rank(b) + 1 && suit(a, difficulty) === suit(b, difficulty);
}

export function canPick(board: Board, { column, index }: Picked) {
  const pile = board.columns[column];
  if (!pile || !Number.isInteger(index) || index < pile.hidden || index >= pile.cards.length)
    return false;
  for (let i = index + 1; i < pile.cards.length; i++) {
    if (!follows(pile.cards[i - 1]!, pile.cards[i]!, board.difficulty)) return false;
  }
  return true;
}

export function canMove(board: Board, from: Picked, to: number) {
  const target = board.columns[to];
  if (!target || from.column === to || !canPick(board, from)) return false;
  const top = target.cards.at(-1);
  return (
    top === undefined || rank(top) === rank(board.columns[from.column]!.cards[from.index]!) + 1
  );
}

export function completeRun({ cards, hidden }: Column, difficulty: Difficulty) {
  const start = cards.length - 13;
  if (start < hidden) return false;
  for (let i = start + 1; i < cards.length; i++) {
    if (!follows(cards[i - 1]!, cards[i]!, difficulty)) return false;
  }
  return true;
}

// A single turn can finish several runs, including one under the moving stack.
function settle(board: Board, piles: readonly Column[], stock = board.stock): Board {
  const completed = [...board.completed];
  const columns = piles.map((pile) => {
    let { cards, hidden } = pile;
    while (completeRun({ cards, hidden }, board.difficulty)) {
      completed.push(suit(cards.at(-1)!, board.difficulty));
      cards = cards.slice(0, -13);
    }
    hidden = Math.max(0, Math.min(hidden, cards.length - 1));
    return { cards, hidden };
  });
  return { ...board, columns, stock, completed, moves: board.moves + 1 };
}

export function move(board: Board, from: Picked, to: number) {
  if (!canMove(board, from, to)) return board;
  const moving = board.columns[from.column]!.cards.slice(from.index);
  return settle(
    board,
    board.columns.map((pile, i) => {
      if (i === from.column) return { ...pile, cards: pile.cards.slice(0, from.index) };
      if (i === to) return { ...pile, cards: [...pile.cards, ...moving] };
      return pile;
    }),
  );
}

export function canDeal(board: Board) {
  return board.stock.length >= 10 && board.columns.every((pile) => pile.cards.length > 0);
}

export function deal(board: Board) {
  if (!canDeal(board)) return board;
  return settle(
    board,
    board.columns.map((pile, i) => ({
      ...pile,
      cards: [...pile.cards, board.stock[i]!],
    })),
    board.stock.slice(10),
  );
}

export function hints(board: Board) {
  const options: { from: Picked; to: number; score: number }[] = [];
  board.columns.forEach(({ cards, hidden }, column) => {
    for (let index = cards.length - 1; index >= hidden; index--) {
      const from = { column, index };
      if (!canPick(board, from)) break;
      const breaksRun =
        index > hidden && follows(cards[index - 1]!, cards[index]!, board.difficulty);
      board.columns.forEach((target, to) => {
        if (!canMove(board, from, to)) return;
        const top = target.cards.at(-1);
        if (top === undefined && index === 0) return;
        const same = top !== undefined && follows(top, cards[index]!, board.difficulty);
        const score = (index === hidden ? 4 : 0) + (same ? 3 : 0) - (breaksRun ? 8 : 0);
        options.push({ from, to, score });
      });
    }
  });
  return options.sort((a, b) => b.score - a.score);
}
