import { useState, type KeyboardEvent } from 'react';
import {
  colOf,
  columns,
  pieceName,
  positionLabel,
  rowOf,
  rows,
  sideName,
  squares,
  type Board,
  type Side,
} from '@/domain/xiangqi';
import styles from './ChessBoard.module.css';

export function ChessBoard({
  board,
  orientation,
  selected,
  targets,
  last,
  checked,
  locked,
  onSquare,
}: {
  board: Board;
  orientation: Side;
  selected: number | null;
  targets: readonly number[];
  last: readonly number[];
  checked: number;
  locked: boolean;
  onSquare: (square: number) => void;
}) {
  const [focus, setFocus] = useState(85);
  const directions = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  };
  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const direction = directions[event.key as keyof typeof directions];
    if (!direction) return;
    event.preventDefault();
    const col = Math.max(0, Math.min(columns - 1, colOf(index) + direction[0]!));
    const row = Math.max(0, Math.min(rows - 1, rowOf(index) + direction[1]!));
    const next = event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(
      `[data-cell="${row * columns + col}"]`,
    );
    next?.focus();
  }
  return (
    <div className={styles.board} role="group" aria-label="中国象棋棋盘">
      <div className={styles.lines} aria-hidden="true">
        <span className={styles.half} />
        <span className={styles.river}>
          <span>楚河</span>
          <span>漢界</span>
        </span>
        <span className={styles.half} />
      </div>
      {squares.map((index) => {
        const square = orientation === 'red' ? index : squares.length - 1 - index;
        const piece = board[square];
        const target = targets.includes(square);
        const description = piece
          ? `${sideName[piece.side]}${piece.covered ? '暗子' : pieceName[piece.side][piece.type]}`
          : '空位';
        return (
          <button
            key={index}
            type="button"
            className={styles.cell}
            data-cell={index}
            data-square={square}
            data-target={target}
            data-last={last.includes(square)}
            data-check={checked === square}
            aria-label={`${positionLabel(square)}，${description}${target ? '，可落子' : ''}${checked === square ? '，被将军' : ''}`}
            aria-pressed={selected === square}
            aria-disabled={locked || undefined}
            tabIndex={index === focus ? 0 : -1}
            onFocus={() => setFocus(index)}
            onKeyDown={(event) => moveFocus(event, index)}
            onClick={() => {
              if (!locked) onSquare(square);
            }}
          >
            {piece && (
              <span className={styles.piece} data-side={piece.side} data-covered={!!piece.covered}>
                {piece.covered ? '◆' : pieceName[piece.side][piece.type]}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
