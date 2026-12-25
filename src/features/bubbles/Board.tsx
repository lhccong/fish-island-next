import { useId, useState, type PointerEvent } from 'react';
import {
  center,
  clampAngle,
  launcher,
  trace,
  width,
  type Game,
  type Color,
} from '@/domain/bubbles';
import { Art } from './Art';
import { names } from './names';
import type { BubbleSession } from './session';
import styles from './Bubbles.module.css';

export type Flight = {
  before: Game;
  turn: NonNullable<ReturnType<BubbleSession['fire']>>;
  duration: number;
};

function direction(event: PointerEvent<HTMLButtonElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  const x = ((event.clientX - rect.left) * width) / rect.width - launcher.x;
  const y = launcher.y - ((event.clientY - rect.top) * 540) / rect.height;
  return clampAngle((Math.atan2(x, Math.max(1, y)) * 180) / Math.PI);
}

export function Board({
  game,
  flight,
  burst,
  ended,
  onFire,
  onSwap,
}: {
  game: Game;
  flight: Flight | null;
  burst: Flight['turn'] | null;
  ended: boolean;
  onFire: (angle: number) => void;
  onSwap: () => void;
}) {
  const prefix = useId();
  const [angle, setAngle] = useState(0);
  const aim = flight || ended ? null : trace(game, angle);
  const target = aim?.path.at(-1);
  const display = flight?.before ?? game;
  const path = (flight?.turn.path ?? aim?.path ?? []).map((p) => p.x + ',' + p.y).join(' ');
  const busy = !!flight || ended;
  return (
    <button
      type="button"
      className={styles.board}
      aria-label={'瞄准发射，' + displayName(game.current, angle)}
      aria-disabled={busy}
      aria-keyshortcuts="ArrowLeft ArrowRight Space Enter ArrowDown"
      onPointerDown={(e) => {
        if (busy || !e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setAngle(direction(e));
      }}
      onPointerMove={(e) => {
        if (
          !busy &&
          e.isPrimary &&
          (e.pointerType === 'mouse' || e.currentTarget.hasPointerCapture(e.pointerId))
        )
          setAngle(direction(e));
      }}
      onPointerUp={(e) => {
        if (busy || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const degrees = direction(e);
        setAngle(degrees);
        onFire(degrees);
      }}
      onKeyDown={(e) => {
        if (busy || e.nativeEvent.isComposing) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          setAngle(clampAngle(angle + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 3)));
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (!e.repeat) onSwap();
        } else if (e.key === 'Enter' && e.repeat) e.preventDefault();
      }}
      onClick={(e) => {
        if (!busy && e.detail === 0) onFire(angle);
      }}
    >
      <svg key={game.shots} viewBox="0 0 400 540" aria-hidden="true">
        <Art prefix={prefix} />
        {display.balls.map((b) => {
          const { x, y } = center(b.id, display.shifted);
          return <use key={b.id} x={x} y={y} href={'#' + prefix + b.color} />;
        })}
        {burst &&
          [...burst.popped, ...burst.fallen].map((b) => {
            const { x, y } = center(b.id, game.shifted);
            return (
              <g key={'burst' + b.id} transform={'translate(' + x + ' ' + y + ')'}>
                <use
                  className={burst.popped.includes(b) ? styles.pop : styles.drop}
                  href={'#' + prefix + b.color}
                />
              </g>
            );
          })}
        {target && (
          <>
            <polyline
              points={path}
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="4"
              strokeDasharray="1 12"
            />
            <use x={target.x} y={target.y} href={'#' + prefix + game.current} opacity=".68" />
            <circle
              cx={target.x}
              cy={target.y}
              r="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
          </>
        )}
        {!ended && (
          <use
            href={'#' + prefix + display.current}
            x={flight ? 0 : launcher.x}
            y={flight ? 0 : launcher.y}
          >
            {flight && (
              <animateMotion path={'M' + path} dur={flight.duration + 'ms'} fill="freeze" />
            )}
          </use>
        )}
      </svg>
    </button>
  );
}

function displayName(color: Color, angle: number) {
  return (
    names[color] +
    (Math.abs(angle) < 0.5
      ? '，正上方'
      : (angle < 0 ? '，向左' : '，向右') + Math.round(Math.abs(angle)) + '度')
  );
}
