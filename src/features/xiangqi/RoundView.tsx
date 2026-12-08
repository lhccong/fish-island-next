import { useState, type ReactNode } from 'react';
import {
  boardOf,
  generalAt,
  inCheck,
  legalTargets,
  notation,
  sideName,
  turnSide,
  winnerOf,
  type Move,
  type Round,
  type Side,
} from '@/domain/xiangqi';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { ChessBoard } from './ChessBoard';
import styles from './Xiangqi.module.css';

export function RoundView({
  round,
  orientation,
  locked,
  thinking = false,
  players,
  sidebar,
  turnStatus,
  actions,
  onMove,
}: {
  round: Round;
  orientation: Side;
  locked: boolean;
  thinking?: boolean;
  players?: ReactNode;
  sidebar?: ReactNode;
  turnStatus?: ReactNode;
  actions?: ReactNode;
  onMove?: (move: Move) => void;
}) {
  const [selection, setSelection] = useState<{ square: number; round: Round } | null>(null);
  const board = boardOf(round);
  const turn = turnSide(round);
  const outcome = winnerOf(round);
  const check = !outcome && inCheck(board, turn, round.variant);
  const selected = selection?.round === round && !locked ? selection.square : null;
  const targets = selected === null ? [] : legalTargets(board, selected, turn, round.variant);
  const last = round.turns.at(-1)?.move;
  function activate(square: number) {
    if (selected !== null && targets.includes(square)) {
      setSelection(null);
      onMove?.({ from: selected, to: square });
      return;
    }
    setSelection(selected !== square && board[square]?.side === turn ? { square, round } : null);
  }
  const reason = outcome && { capture: '擒将', mate: '将死', stalemate: '困毙' }[outcome.reason];
  return (
    <section className={styles.match} aria-label="当前棋局">
      <div className={styles.layout} data-online={!!sidebar}>
        <div className={styles.playArea}>
          {players}
          <div className={styles.turn}>
            <span>{round.variant === 'hidden' ? '揭棋' : '传统象棋'}</span>
            {turnStatus ??
              (thinking && !outcome ? (
                <LoadingIndicator compact>电脑思考中…</LoadingIndicator>
              ) : (
                <strong role="status" data-side={outcome?.winner ?? turn}>
                  {outcome
                    ? `${sideName[outcome.winner]}胜 · ${reason}`
                    : `${sideName[turn]}走棋${check ? ' · 被将军' : ''}`}
                </strong>
              ))}
          </div>
          <ChessBoard
            board={board}
            orientation={orientation}
            selected={selected}
            targets={targets}
            last={last ? [last.from, last.to] : []}
            checked={check ? generalAt(board, turn) : -1}
            locked={locked || !!outcome}
            onSquare={activate}
          />
          {actions && <div className={styles.actions}>{actions}</div>}
        </div>
        <div className={styles.roundAside}>
          {sidebar}
          <section className={styles.history} aria-label="棋谱">
            <h2>棋谱</h2>
            {round.turns.length ? (
              <ol reversed start={round.turns.length}>
                {round.turns.toReversed().map((entry, index) => (
                  <li key={round.turns.length - index}>
                    <span>{sideName[entry.piece.side]}</span>
                    {notation(entry)}
                  </li>
                ))}
              </ol>
            ) : (
              <p>落子后显示棋谱</p>
            )}
          </section>
        </div>
      </div>
    </section>
  );
}
