export const pieces = [
  { name: '小鱼', width: 2, height: 2 },
  { name: '蓝鲸', width: 2, height: 1 },
  ...['章鱼', '水母', '海龟', '螃蟹'].map((name) => ({ name, width: 1, height: 2 })),
  ...['甲', '乙', '丙', '丁'].map((id) => ({ name: '贝壳' + id, width: 1, height: 1 })),
];

export type Board = readonly number[];
export const directions = [-4, 4, -1, 1] as const;
export type Direction = (typeof directions)[number];
export type Move = { piece: number; direction: Direction };

export const escaped = (board: Board) => board[0] === 13;

// Each bit represents one square. Zero marks positions outside the tray.
const masks = pieces.map(({ width, height }) =>
  Array.from({ length: 20 }, (_, cell) => {
    if ((cell % 4) + width > 4 || Math.floor(cell / 4) + height > 5) return 0;
    const row = width === 2 ? 3 : 1;
    return (height === 2 ? row | (row << 4) : row) << cell;
  }),
);

export function legalMoves(board: Board): Move[] {
  if (escaped(board)) return [];
  const occupied = board.reduce((mask, cell, piece) => mask | masks[piece]![cell]!, 0);
  const moves: Move[] = [];
  board.forEach((cell, piece) => {
    const shape = masks[piece]!;
    const others = occupied ^ shape[cell]!;
    for (const direction of directions) {
      if ((direction === -1 && cell % 4 === 0) || (direction === 1 && cell % 4 === 3)) continue;
      const target = shape[cell + direction];
      if (target && !(target & others)) moves.push({ piece, direction });
    }
  });
  return moves;
}

export function applyMove(board: Board, { piece, direction }: Move): Board {
  return board.with(piece, board[piece]! + direction);
}

// Equal-sized pieces are interchangeable. Their top-left squares fit in two 20-bit masks.
function positionKey(board: Board) {
  const mask = (from: number, to: number) => {
    let bits = 0;
    for (let i = from; i < to; i++) bits |= 1 << board[i]!;
    return bits;
  };
  return ((board[0]! * 20 + board[1]!) * 2 ** 20 + mask(2, 6)) * 2 ** 20 + mask(6, 10);
}

type Node = { board: Board; via?: { parent: Node; move: Move } };

export function* solve(board: Board): Generator<void, Move[]> {
  const queue: Node[] = [{ board }];
  const seen = new Set([positionKey(board)]);
  for (let i = 0; i < queue.length; i++) {
    if (i % 500 === 499) yield;
    const node = queue[i]!;
    if (escaped(node.board)) {
      const path: Move[] = [];
      for (let step = node.via; step; step = step.parent.via) path.push(step.move);
      return path.reverse();
    }
    for (const move of legalMoves(node.board)) {
      const next = applyMove(node.board, move);
      const key = positionKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ board: next, via: { parent: node, move } });
    }
  }
  return [];
}
