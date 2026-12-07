import { useRef, type CSSProperties, type PointerEvent, type RefObject } from 'react';
import { boardSize, type Direction } from '@/domain/merge-2048';
import styles from './Merge2048.module.css';

export function Board({
  board,
  moveNumber,
  spawned,
  merged,
  boardRef,
  hintId,
  onMove,
}: {
  board: readonly number[];
  moveNumber: number;
  spawned: number | undefined;
  merged: readonly number[];
  boardRef: RefObject<HTMLDivElement | null>;
  hintId: string;
  onMove: (direction: Direction) => void;
}) {
  const gesture = useRef<{ pointer: number; x: number; y: number } | null>(null);
  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary) {
      gesture.current = null;
      return;
    }
    if (event.button !== 0) return;
    gesture.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const finish = (event: PointerEvent<HTMLDivElement>) => {
    const origin = gesture.current;
    if (!origin || origin.pointer !== event.pointerId) return;
    gesture.current = null;
    const x = event.clientX - origin.x;
    const y = event.clientY - origin.y;
    if (Math.max(Math.abs(x), Math.abs(y)) < 24) return;
    onMove(Math.abs(x) >= Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up');
  };

  return (
    <div
      ref={boardRef}
      className={styles.board}
      role="group"
      aria-label="2048 棋盘"
      aria-describedby={hintId}
      tabIndex={0}
      onPointerDown={start}
      onPointerUp={finish}
      onPointerCancel={() => {
        gesture.current = null;
      }}
      onLostPointerCapture={() => {
        gesture.current = null;
      }}
    >
      <ol
        role="list"
        aria-label={`${boardSize} 行 ${boardSize} 列，从左到右、从上到下的方格`}
        className={styles.cells}
        style={{ '--board-size': boardSize } as CSSProperties}
      >
        {board.map((value, index) => {
          const row = Math.floor(index / boardSize) + 1;
          const col = (index % boardSize) + 1;
          const effect = spawned === index ? 'spawn' : merged.includes(index) ? 'merge' : undefined;
          return (
            <li className={styles.cell} key={`${row}:${col}`}>
              <span
                className={styles.screenReader}
              >{`第 ${row} 行第 ${col} 列，${value || '空'}`}</span>
              {value > 0 && (
                <span
                  key={effect ? moveNumber : 'still'}
                  className={styles.tile}
                  data-level={Math.min(Math.log2(value), 11)}
                  data-effect={effect}
                  data-digits={String(value).length}
                  aria-hidden="true"
                >
                  {value}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
