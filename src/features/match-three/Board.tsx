import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Fish, Star, Turtle, Umbrella, Bubbles } from 'lucide-react';
import { adjacent, creatures, side, type Board as Grid } from '@/domain/match-three';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import type { Frame } from './useTurn';
import styles from './Board.module.css';

const art = '/assets/match-three.svg';
const symbols = ['star', 'jelly', 'fish', 'turtle', 'octopus'];
const icons = [Star, Umbrella, Fish, Turtle, Bubbles];
const offsets: Record<string, number> = {
  ArrowUp: -side,
  ArrowDown: side,
  ArrowLeft: -1,
  ArrowRight: 1,
};
type Drag = { id: number; from: number; x: number; y: number };

function motion(frame: Frame | undefined, id: number) {
  if (!frame) return;
  if ('pair' in frame) {
    const { from, to } = frame.pair;
    if (id === from || id === to) {
      const shift = (id === from ? to : from) - id;
      return { effect: frame.kind, x: shift % side, y: Math.trunc(shift / side) };
    }
  } else if (frame.kind === 'pop' && frame.wave.cleared.has(id)) return { effect: 'pop' };
  else if (frame.kind === 'fall' && frame.wave.falls[id])
    return { effect: 'fall', y: -frame.wave.falls[id]! };
}

interface Props {
  board: Grid;
  frame: Frame | undefined;
  selected: number | null;
  tip: { from: number; to: number } | undefined;
  done: boolean;
  onSelect: (id: number) => void;
  onSwap: (from: number, to: number) => void;
}
export function Board({ board, frame, selected, tip, done, onSelect, onSwap }: Props) {
  const [artwork, setArtwork] = useState<'pending' | 'ready' | 'failed'>('pending');
  const [cursor, setCursor] = useState(0);
  const drag = useRef<Drag | null>(null);
  const swiped = useRef(false);
  useEffect(() => {
    const image = new Image();
    image.onload = () => setArtwork('ready');
    image.onerror = () => setArtwork('failed');
    image.src = art;
    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, []);
  function release(event: PointerEvent<HTMLButtonElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    drag.current = null;
    const dx = event.clientX - start.x,
      dy = event.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 12) return;
    swiped.current = true;
    const shift = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * side;
    onSwap(start.from, start.from + shift);
  }
  if (artwork === 'pending')
    return (
      <div className={styles.loading}>
        <LoadingIndicator>正在准备棋盘…</LoadingIndicator>
      </div>
    );
  return (
    <div className={styles.board} role="group" aria-label="海岛消消乐棋盘" aria-busy={!!frame}>
      {(frame?.board ?? board).map((kind, id) => {
        const mark = tip?.from === id || tip?.to === id;
        const move = motion(frame, id);
        const Icon = icons[kind]!;
        const label =
          creatures[kind] +
          '，第' +
          (Math.floor(id / side) + 1) +
          '行第' +
          ((id % side) + 1) +
          '列';
        return (
          <button
            key={id}
            type="button"
            className={styles.cell}
            data-kind={symbols[kind]}
            data-hint={mark || undefined}
            aria-label={mark ? label + '，提示交换' : label}
            aria-pressed={selected === id}
            aria-disabled={!!frame || done}
            tabIndex={cursor === id && !done ? 0 : -1}
            onFocus={() => setCursor(id)}
            onPointerDown={(event) => {
              if (event.button !== 0 || !event.isPrimary) return;
              swiped.current = !!frame || done;
              if (swiped.current) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = { id: event.pointerId, from: id, x: event.clientX, y: event.clientY };
            }}
            onPointerCancel={() => {
              drag.current = null;
            }}
            onPointerUp={release}
            onClick={(event) => {
              if (!done && (!event.detail || !swiped.current)) onSelect(id);
            }}
            onKeyDown={(event) => {
              const shift = offsets[event.key];
              if (!shift || done) return;
              event.preventDefault();
              if (adjacent(id, id + shift))
                event.currentTarget.parentElement?.querySelectorAll('button')[id + shift]?.focus();
            }}
          >
            <span
              className={styles.tile}
              data-effect={move?.effect}
              style={
                move
                  ? ({
                      '--x': (move.x ?? 0) * 100 + '%',
                      '--y': (move.y ?? 0) * 100 + '%',
                    } as CSSProperties)
                  : undefined
              }
            >
              {artwork === 'ready' ? (
                <svg aria-hidden="true" focusable="false">
                  <use href={art + '#' + symbols[kind]} />
                </svg>
              ) : (
                <Icon aria-hidden="true" />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
