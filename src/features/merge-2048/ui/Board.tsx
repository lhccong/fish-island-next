import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type RefObject,
} from 'react';
import { boardSize, type Direction, type TurnMotion } from '@/domain/merge-2048';
import styles from './Merge2048.module.css';

const slideTime = 126;
const feedbackTime = 130;
const gridStyle = {
  '--board-size': boardSize,
  '--slide-time': `${slideTime}ms`,
  '--feedback-time': `${feedbackTime}ms`,
} as CSSProperties;

function shiftFromCell(from: number, to: number) {
  return {
    '--shift-x': (from % boardSize) - (to % boardSize),
    '--shift-y': Math.floor(from / boardSize) - Math.floor(to / boardSize),
  } as CSSProperties;
}

function Tile({
  value,
  effect,
  shift,
}: {
  value: number;
  effect?: 'slide' | 'merge-source' | 'merge' | 'spawn' | undefined;
  shift?: CSSProperties | undefined;
}) {
  return (
    <span
      className={styles.tile}
      data-level={Math.min(Math.log2(value), 11)}
      data-effect={effect}
      data-digits={String(value).length}
      style={shift}
      aria-hidden="true"
    >
      {value}
    </span>
  );
}

export function Board({
  board,
  moveNumber,
  motion,
  boardRef,
  hintId,
  onMove,
}: {
  board: readonly number[];
  moveNumber: number;
  motion: TurnMotion | null;
  boardRef: RefObject<HTMLDivElement | null>;
  hintId: string;
  onMove: (direction: Direction) => void;
}) {
  const [settledMotion, setSettledMotion] = useState(motion);
  const activeMotion = motion === settledMotion ? null : motion;
  useEffect(() => {
    if (!activeMotion) return;
    // Clear temporary tiles even if the board is hidden and CSS animations are canceled.
    const timeout = window.setTimeout(
      () => setSettledMotion(activeMotion),
      slideTime + feedbackTime + 32,
    );
    return () => window.clearTimeout(timeout);
  }, [activeMotion]);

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
        style={gridStyle}
      >
        {board.map((value, index) => {
          const row = Math.floor(index / boardSize) + 1;
          const col = (index % boardSize) + 1;
          const arrival = activeMotion?.arrivals.find(({ to }) => to === index);
          const merging = arrival?.sources.length === 2;
          const effect =
            activeMotion?.spawned === index
              ? 'spawn'
              : merging
                ? 'merge'
                : arrival
                  ? 'slide'
                  : undefined;
          return (
            <li className={styles.cell} key={`${row}:${col}`}>
              <span
                className={styles.screenReader}
              >{`第 ${row} 行第 ${col} 列，${value || '空'}`}</span>
              {value > 0 && (
                <Tile
                  key={effect ? moveNumber : 'still'}
                  value={value}
                  effect={effect}
                  shift={
                    effect === 'slide' && arrival
                      ? shiftFromCell(arrival.sources[0]!.index, index)
                      : undefined
                  }
                />
              )}
              {merging &&
                arrival.sources.map((source) => (
                  <Tile
                    key={`${moveNumber}:${source.index}`}
                    value={source.value}
                    effect="merge-source"
                    shift={shiftFromCell(source.index, index)}
                  />
                ))}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
