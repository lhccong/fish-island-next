import { otherSide, rowOf, type Board, type Move, type Side, type Variant } from './board';
import { applyMove, inCheck, legalMoves } from './rules';

const value = {
  general: 100000,
  chariot: 900,
  cannon: 460,
  horse: 420,
  elephant: 210,
  advisor: 210,
  soldier: 100,
};

function evaluate(board: Board, side: Side) {
  return board.reduce((score, piece, square) => {
    if (!piece) return score;
    const type = piece.covered ?? piece.type;
    const advance = piece.side === 'red' ? 9 - rowOf(square) : rowOf(square);
    const bonus = type === 'soldier' ? advance * 9 : 0;
    return score + (piece.side === side ? 1 : -1) * (value[type] + bonus);
  }, 0);
}

function preview(board: Board, move: Move) {
  return applyMove(board, move, board[move.from]?.covered ?? board[move.from]?.type);
}

export function chooseMove(board: Board, side: Side, variant: Variant): Move | null {
  const opponent = otherSide(side);
  const candidates = Array.from(legalMoves(board, side, variant), (move) => {
    const next = preview(board, move);
    return {
      move,
      next,
      score: evaluate(next, side) + (inCheck(next, opponent, variant) ? 35 : 0),
    };
  }).sort((a, b) => b.score - a.score);
  let best: Move | null = null;
  let bestScore = -Infinity;
  for (const { move, next, score } of candidates.slice(0, 12)) {
    const replies = [...legalMoves(next, opponent, variant)];
    if (!replies.length) return move;
    const worst = Math.min(...replies.map((reply) => evaluate(preview(next, reply), side)));
    if (worst + score / 20 > bestScore) {
      best = move;
      bestScore = worst + score / 20;
    }
  }
  return best;
}
