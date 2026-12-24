import { applyMove, escaped, legalMoves, type Board, type Move } from './rules';

export const levels = [
  { id: 'easy', name: '初试身手', start: [8, 14, 3, 2, 1, 0, 10, 16, 18, 11] },
  { id: 'medium', name: '突围奇兵', start: [6, 14, 1, 9, 0, 8, 2, 16, 19, 3] },
  { id: 'classic', name: '横刀立马', start: [1, 9, 0, 3, 8, 11, 13, 14, 16, 19] },
] as const;
export type Level = (typeof levels)[number]['id'];
export type Round = { board: Board; moves: readonly Move[]; best: number | null };
export type Game = { level: Level; rounds: Record<Level, Round> };
export interface GameStorage {
  load(): Game | null;
  save(game: Game): void;
}

export function startRound(level: Level, best: number | null = null): Round {
  return { board: levels.find((item) => item.id === level)!.start, moves: [], best };
}

export function newGame(): Game {
  return {
    level: 'classic',
    rounds: {
      easy: startRound('easy'),
      medium: startRound('medium'),
      classic: startRound('classic'),
    },
  };
}

export function slide(round: Round, move: Move): Round {
  if (
    !legalMoves(round.board).some(
      (item) => item.piece === move.piece && item.direction === move.direction,
    )
  )
    return round;
  const board = applyMove(round.board, move);
  const moves = [...round.moves, move];
  return {
    board,
    moves,
    best: escaped(board) ? Math.min(round.best ?? Infinity, moves.length) : round.best,
  };
}

export function undo(round: Round): Round {
  const last = round.moves.at(-1);
  if (!last) return round;
  const board = round.board.with(last.piece, round.board[last.piece]! - last.direction);
  return { ...round, board, moves: round.moves.slice(0, -1) };
}
