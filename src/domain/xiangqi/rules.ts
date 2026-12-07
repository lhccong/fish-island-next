import {
  colOf,
  columns,
  otherSide,
  rowOf,
  squares,
  validSquare,
  type Board,
  type Move,
  type Side,
  type Variant,
} from './board';

function inPalace(side: Side, square: number) {
  const col = colOf(square);
  return col >= 3 && col <= 5 && (side === 'red' ? rowOf(square) >= 7 : rowOf(square) <= 2);
}

function homeHalf(side: Side, square: number) {
  return side === 'red' ? rowOf(square) >= 5 : rowOf(square) <= 4;
}

function screens(board: Board, from: number, to: number, step: number) {
  let count = 0;
  for (let cursor = from + step; cursor !== to; cursor += step) {
    if (board[cursor]) count++;
  }
  return count;
}

function followsPieceRule(board: Board, { from, to }: Move, variant: Variant): boolean {
  const piece = board[from];
  const target = board[to];
  if (!piece || from === to || target?.side === piece.side) return false;
  const dy = rowOf(to) - rowOf(from);
  const dx = colOf(to) - colOf(from);
  const x = Math.abs(dx);
  const y = Math.abs(dy);
  const straight = x === 0 || y === 0;
  const step = x === 0 ? Math.sign(dy) * columns : Math.sign(dx);
  const roaming = variant === 'hidden' && !piece.covered;
  const type = piece.covered ?? piece.type;
  switch (type) {
    case 'general':
      return (
        (x + y === 1 && inPalace(piece.side, to)) ||
        (x === 0 && target?.type === 'general' && screens(board, from, to, step) === 0)
      );
    case 'advisor':
      return x === 1 && y === 1 && (roaming || inPalace(piece.side, to));
    case 'elephant':
      return (
        x === 2 &&
        y === 2 &&
        (roaming || homeHalf(piece.side, to)) &&
        !board[from + (dy / 2) * columns + dx / 2]
      );
    case 'horse':
      return x * y === 2 && !board[from + (y === 2 ? Math.sign(dy) * columns : Math.sign(dx))];
    case 'chariot':
    case 'cannon':
      return straight && screens(board, from, to, step) === (type === 'cannon' && target ? 1 : 0);
    case 'soldier':
      return (
        (x === 0 && dy === (piece.side === 'red' ? -1 : 1)) ||
        (y === 0 && x === 1 && !homeHalf(piece.side, from))
      );
  }
}

export function generalAt(board: Board, side: Side) {
  return board.findIndex((piece) => piece?.side === side && piece.type === 'general');
}

export function inCheck(board: Board, side: Side, variant: Variant) {
  const to = generalAt(board, side);
  return (
    to < 0 ||
    board.some(
      (piece, from) =>
        piece?.side === otherSide(side) && followsPieceRule(board, { from, to }, variant),
    )
  );
}

export function applyMove(board: Board, { from, to }: Move, reveal = board[from]?.type): Board {
  const piece = board[from];
  if (!piece || !reveal) return board;
  const next = [...board];
  next[from] = null;
  next[to] = { side: piece.side, type: reveal };
  return next;
}

export function isLegal(board: Board, move: Move, side: Side, variant: Variant) {
  return (
    validSquare(move.from) &&
    validSquare(move.to) &&
    board[move.from]?.side === side &&
    followsPieceRule(board, move, variant) &&
    !inCheck(applyMove(board, move), side, variant)
  );
}

export function legalTargets(board: Board, from: number, side: Side, variant: Variant) {
  return squares.filter((to) => isLegal(board, { from, to }, side, variant));
}

export function* legalMoves(board: Board, side: Side, variant: Variant) {
  for (const from of squares) {
    if (board[from]?.side !== side) continue;
    for (const to of legalTargets(board, from, side, variant)) yield { from, to };
  }
}

export function result(board: Board, turn: Side, variant: Variant) {
  if (!legalMoves(board, turn, variant).next().done && generalAt(board, turn) >= 0) return null;
  const reason =
    generalAt(board, turn) < 0 ? 'capture' : inCheck(board, turn, variant) ? 'mate' : 'stalemate';
  return { winner: otherSide(turn), reason } as const;
}
