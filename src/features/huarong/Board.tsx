import { useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ChevronsDown,
  Waves,
  Fish,
  FishSymbol,
  Shell,
  Turtle,
  Umbrella,
  Bubbles,
  Shrimp,
} from 'lucide-react';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import {
  escaped,
  legalMoves,
  pieces,
  type Board,
  type Direction,
  type Move,
} from '@/domain/huarong';
import styles from './Board.module.css';
import { directionNames } from './directions';

const arrows = { '-4': ArrowUp, '4': ArrowDown, '-1': ArrowLeft, '1': ArrowRight };
const artwork = '/assets/huarong.svg?v=reef';
const creatures = ['fish', 'whale', 'octopus', 'jelly', 'turtle', 'crab'] as const;
const fallback = {
  fish: Fish,
  whale: FishSymbol,
  octopus: Bubbles,
  jelly: Umbrella,
  turtle: Turtle,
  crab: Shrimp,
  shell: Shell,
};
const keys: Record<string, Direction> = { ArrowUp: -4, ArrowDown: 4, ArrowLeft: -1, ArrowRight: 1 };
function position(cell: number, width = 1, height = 1) {
  return {
    left: (cell % 4) * 25 + '%',
    top: Math.floor(cell / 4) * 20 + '%',
    width: width * 25 + '%',
    height: height * 20 + '%',
  };
}

type Drag = { id: number; x: number; y: number; piece: number };
export function PuzzleBoard({
  board,
  selected,
  hint,
  onSelect,
  onMove,
}: {
  board: Board;
  selected: number | null;
  hint: Move | undefined;
  onSelect: (piece: number | null) => void;
  onMove: (move: Move) => void;
}) {
  const drag = useRef<Drag | null>(null);
  const [art, setArt] = useState<'loading' | 'ready' | 'fallback'>('loading');
  useEffect(() => {
    const image = new Image();
    image.onload = () => setArt('ready');
    image.onerror = () => setArt('fallback');
    image.src = artwork;
    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, []);
  const swiped = useRef(false);
  const done = escaped(board);
  const moves = legalMoves(board);
  function attempt(piece: number, direction?: Direction) {
    const options = moves.filter(
      (m) => m.piece === piece && (!direction || direction === m.direction),
    );
    if (options.length === 1) onMove(options[0]!);
    else onSelect(selected === piece ? null : piece);
  }
  function release(event: PointerEvent<HTMLButtonElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    drag.current = null;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 12) return;
    swiped.current = true;
    attempt(start.piece, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : -1) : dy > 0 ? 4 : -4);
  }
  return (
    <div className={styles.tray}>
      {art === 'loading' && (
        <div className={styles.loading}>
          <LoadingIndicator>正在准备棋盘…</LoadingIndicator>
        </div>
      )}
      <div
        className={styles.board}
        role="group"
        aria-label="摸鱼华容道棋盘"
        hidden={art === 'loading'}
      >
        {pieces.map(({ name, width, height }, piece) => {
          const kind = creatures[piece] ?? 'shell';
          const Icon = fallback[kind];
          const cell = board[piece]!;
          const available = moves.filter((m) => m.piece === piece);
          const label = available.map((m) => directionNames[m.direction]).join('、');
          return (
            <button
              type="button"
              key={name}
              className={styles.piece}
              data-kind={kind}
              aria-label={
                name +
                '，第' +
                (Math.floor(cell / 4) + 1) +
                '行第' +
                ((cell % 4) + 1) +
                '列，' +
                (done ? '已通关' : label ? '可向' + label + '移动' : '被挡住')
              }
              aria-pressed={selected === piece}
              disabled={done}
              style={position(cell, width, height)}
              onPointerDown={(event) => {
                if (event.button !== 0 || !event.isPrimary) return;
                swiped.current = false;
                event.currentTarget.setPointerCapture(event.pointerId);
                drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, piece };
              }}
              onPointerCancel={() => {
                drag.current = null;
              }}
              onPointerUp={release}
              onClick={(event) => {
                if (!event.detail || !swiped.current) attempt(piece);
              }}
              onKeyDown={(event) => {
                const direction = keys[event.key];
                if (!direction) return;
                event.preventDefault();
                attempt(piece, direction);
              }}
            >
              {art === 'fallback' ? (
                <Icon className={styles.fallback} aria-hidden="true" />
              ) : (
                <svg className={styles.creature} aria-hidden="true" focusable="false">
                  <use href={artwork + '#' + kind} />
                </svg>
              )}
            </button>
          );
        })}
        {moves
          .filter((move) => move.piece === selected && (!hint || move.direction === hint.direction))
          .map((move) => {
            const { piece, direction } = move;
            const { width, height } = pieces[piece]!;
            const Arrow = arrows[direction];
            const cell =
              board[piece]! + (direction === 1 ? width : direction === 4 ? height * 4 : direction);
            return (
              <button
                className={styles.target}
                key={direction}
                type="button"
                style={position(
                  cell,
                  Math.abs(direction) === 4 ? width : 1,
                  Math.abs(direction) === 1 ? height : 1,
                )}
                aria-label={pieces[piece]!.name + '向' + directionNames[direction] + '移动'}
                onClick={() => onMove(move)}
              >
                <Arrow aria-hidden="true" />
              </button>
            );
          })}
      </div>
      <span className={styles.exit} role="img" aria-label="出海口">
        <Waves className={styles.wave} size={18} aria-hidden="true" />
        <ChevronsDown size={24} aria-hidden="true" />
        <Waves className={styles.wave} size={18} aria-hidden="true" />
      </span>
    </div>
  );
}
