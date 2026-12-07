import {
  colOf,
  columns,
  coveredCount,
  createBoard,
  pieceName,
  rowOf,
  type Board,
  type Move,
  type Piece,
  type PieceType,
  type Side,
  type Variant,
} from './board';
import { applyMove, isLegal, result } from './rules';

export type LocalMode = 'computer' | 'local';
export type LocalSettings = Readonly<{ variant: Variant; mode: LocalMode; side: Side }>;
export type Turn = Readonly<{ move: Move; piece: Piece; captured: Piece | null; after: Board }>;
export type PublicMove = { side: Side; move: Move; reveal?: PieceType; number?: number };
export type Round = Readonly<{ variant: Variant; initial: Board; turns: readonly Turn[] }>;
export type LocalRound = Round & LocalSettings;
export const turnSide = (round: Round): Side => (round.turns.length % 2 ? 'black' : 'red');
export const boardOf = (round: Round): Board => round.turns.at(-1)?.after ?? round.initial;
export const winnerOf = (round: Round) => result(boardOf(round), turnSide(round), round.variant);

export function newLocalRound(settings: LocalSettings): LocalRound {
  return { ...settings, initial: createBoard(settings.variant), turns: [] };
}

export function playTurn<T extends Round>(round: T, move: Move, reveal?: PieceType): T {
  const board = boardOf(round);
  const side = turnSide(round);
  const source = board[move.from];
  if (!source || !isLegal(board, move, side, round.variant) || winnerOf(round)) return round;
  if (reveal !== undefined && (!source.covered || !coveredCount(reveal))) return round;
  const after = applyMove(board, move, reveal);
  return {
    ...round,
    turns: [...round.turns, { move, after, piece: source, captured: board[move.to] ?? null }],
  };
}

export function undoTurns(round: LocalRound): LocalRound {
  if (round.variant === 'hidden') return round;
  const steps = round.mode === 'local' ? 1 : turnSide(round) === round.side ? 2 : 1;
  const opening = round.mode === 'computer' && round.side === 'black' ? 1 : 0;
  if (round.turns.length - steps < opening) return round;
  return { ...round, turns: round.turns.slice(0, -steps) };
}

const numerals = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
export function notation(turn: Turn): string {
  const {
    piece,
    move: { from, to },
    after,
  } = turn;
  const revealed = after[to]!;
  const red = piece.side === 'red';
  const number = (value: number) => (red ? numerals[value] : String(value));
  const file = (square: number) => number(red ? columns - colOf(square) : colOf(square) + 1);
  const dy = rowOf(to) - rowOf(from);
  const action = dy === 0 ? '平' : dy < 0 === red ? '进' : '退';
  const distance = colOf(from) === colOf(to) ? number(Math.abs(dy)) : file(to);
  const name = piece.covered ? '暗子' : pieceName[piece.side][piece.type];
  return `${name}${file(from)}${action}${distance}${piece.covered ? ` · 揭${pieceName[revealed.side][revealed.type]}` : ''}`;
}

function remoteRevealAllowed(round: Round, piece: Piece, type: PieceType | undefined) {
  if (!piece.covered) return type === undefined;
  if (!type) return false;
  const revealed = round.turns.filter(
    (turn) =>
      turn.piece.side === piece.side &&
      turn.piece.covered &&
      turn.after[turn.move.to]?.type === type,
  );
  return revealed.length < coveredCount(type);
}

export function newOnlineRound(variant: Variant, maskedSide: Side | 'both'): Round {
  return { variant, initial: createBoard(variant, Math.random, maskedSide), turns: [] };
}

export function applyPublicMove(round: Round, move: PublicMove): Round {
  if (
    move.side !== turnSide(round) ||
    (move.number !== undefined && move.number !== round.turns.length + 1)
  )
    return round;
  const piece = boardOf(round)[move.move.from];
  return piece && remoteRevealAllowed(round, piece, move.reveal)
    ? playTurn(round, move.move, move.reveal)
    : round;
}

export function replayPublicMoves(variant: Variant, moves: readonly PublicMove[]) {
  let round = newOnlineRound(variant, 'both');
  for (const move of moves) {
    const next = applyPublicMove(round, move);
    if (next === round) return null;
    round = next;
  }
  return round;
}
