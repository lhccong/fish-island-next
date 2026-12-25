export const side = 6;
const count = side * side;
export const creatures = ['海星', '水母', '小鱼', '海龟', '章鱼'] as const;
export type Board = readonly number[];
export type Game = {
  board: Board;
  level: number;
  moves: number;
  score: number;
  best: number;
};
export interface GameStorage {
  load(): Game | null;
  save(game: Game): void;
}
export const moveLimit = 12;
export const target = (level: number) => 420 + Math.min(level - 1, 9) * 60;
export const outcome = ({ score, level, moves }: Game) =>
  score >= target(level) ? 'won' : moves === 0 ? 'lost' : 'playing';

export function adjacent(a: number, b: number) {
  return (
    Number.isInteger(a) &&
    Number.isInteger(b) &&
    Math.min(a, b) >= 0 &&
    Math.max(a, b) < count &&
    (Math.abs(a - b) === side ||
      (Math.abs(a - b) === 1 && Math.floor(a / side) === Math.floor(b / side)))
  );
}

function exchange(board: Board, a: number, b: number) {
  const next = [...board];
  next[a] = board[b]!;
  next[b] = board[a]!;
  return next;
}

const lines = Array.from({ length: side }, (_, i) =>
  Array.from({ length: side }, (_, j) => i * side + j),
);
const axes = [...lines, ...lines.map((_, col) => lines.map((row) => row[col]!))];

export function matches(board: Board) {
  const cleared = new Set<number>();
  let longest = 0;
  for (const line of axes) {
    for (let i = 0; i < side;) {
      const kind = board[line[i]!]!;
      let end = i + 1;
      while (end < side && board[line[end]!] === kind) end++;
      const size = end - i;
      if (size >= 3) {
        longest = Math.max(longest, size);
        if (size >= 5)
          board.forEach((value, id) => {
            if (value === kind) cleared.add(id);
          });
        else for (const id of size === 4 ? line : line.slice(i, end)) cleared.add(id);
      }
      i = end;
    }
  }
  return { cleared, longest };
}

export function hint(board: Board) {
  let best: { from: number; to: number; size: number } | undefined;
  for (let from = 0; from < count; from++) {
    for (const to of [from + 1, from + side]) {
      if (!adjacent(from, to) || board[from] === board[to]) continue;
      const size = matches(exchange(board, from, to)).cleared.size;
      if (size && size > (best?.size ?? 0)) best = { from, to, size };
    }
  }
  return best;
}

function freshBoard(random: () => number) {
  const kinds = creatures.map((_, i) => i);
  for (let attempt = 0; attempt < 8; attempt++) {
    const board: number[] = [];
    for (let i = 0; i < count; i++) {
      const legal = kinds.filter(
        (k) =>
          !(i % side >= 2 && board[i - 1] === k && board[i - 2] === k) &&
          !(board[i - side] === k && board[i - 2 * side] === k),
      );
      board.push(legal[Math.floor(random() * legal.length)]!);
    }
    if (hint(board)) return board;
  }
  // Guaranteed opening swap between the second and eighth cells.
  return [
    0, 1, 0, 3, 4, 2, 2, 0, 3, 1, 2, 4, 1, 3, 4, 2, 0, 1, 4, 2, 0, 3, 1, 2, 3, 4, 1, 0, 2, 3, 0, 1,
    2, 3, 4, 0,
  ];
}

export function start(level = 1, best = 0, random = Math.random): Game {
  return { level, best, moves: moveLimit, score: 0, board: freshBoard(random) };
}

export function refill(board: Board, cleared: Set<number>, random: () => number) {
  const next = [...board];
  const falls = Array<number>(count).fill(0);
  for (let col = 0; col < side; col++) {
    let gaps = 0;
    for (let i = count - side + col; i >= 0; i -= side) {
      if (cleared.has(i)) gaps++;
      else {
        next[i + gaps * side] = board[i]!;
        falls[i + gaps * side] = gaps;
      }
    }
    for (let row = 0; row < gaps; row++) {
      const i = row * side + col;
      next[i] = Math.floor(random() * creatures.length);
      falls[i] = gaps;
    }
  }
  return { board: next, falls };
}

export type Wave = ReturnType<typeof matches> &
  ReturnType<typeof refill> & {
    before: Board;
    points: number;
  };

export function play(game: Game, from: number, to: number, random = Math.random) {
  if (outcome(game) !== 'playing' || !adjacent(from, to) || game.board[from] === game.board[to])
    return null;
  let board = exchange(game.board, from, to);
  const waves: Wave[] = [];
  let score = game.score;
  // Bound work even if a random source repeatedly fills with the same creature.
  while (waves.length < 24) {
    const match = matches(board);
    if (!match.cleared.size) break;
    const drop = refill(board, match.cleared, random);
    const points = match.cleared.size * 10 * (waves.length + 1);
    score += points;
    waves.push({ ...match, ...drop, before: board, points });
    board = drop.board;
  }
  if (!waves.length) return null;
  const shuffled = matches(board).cleared.size > 0 || !hint(board);
  const next: Game = {
    ...game,
    board: shuffled ? freshBoard(random) : board,
    score,
    best: Math.max(game.best, score),
    moves: game.moves - 1,
  };
  return { game: next, waves, shuffled };
}

export function isPlayableBoard(value: unknown): value is Board {
  return (
    Array.isArray(value) &&
    value.length === count &&
    value.every(
      (k: unknown) =>
        typeof k === 'number' && Number.isInteger(k) && k >= 0 && k < creatures.length,
    ) &&
    !matches(value).cleared.size &&
    !!hint(value)
  );
}
