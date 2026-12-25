import { useId, useRef, type PointerEvent } from 'react';
import { heading, size, type Direction, type Game } from '@/domain/snake';
import styles from './Snake.module.css';

const cell = 24;
const extent = size * cell;
const x = (id: number) => ((id % size) + 0.5) * cell;
const y = (id: number) => (Math.floor(id / size) + 0.5) * cell;
const position = (id: number) => `第${Math.floor(id / size) + 1}行第${(id % size) + 1}列`;
const rotation = { up: -90, right: 0, down: 90, left: 180 };

export function Board({ game, onTurn }: { game: Game; onTurn: (d: Direction) => void }) {
  const pattern = useId();
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const { body, apple } = game;
  const head = body[0]!;
  const points = body.map((id) => x(id) + ',' + y(id)).join(' ');

  function swipe(event: PointerEvent<SVGSVGElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x,
      dy = event.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) return;
    onTurn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
    drag.current = null;
  }

  return (
    <svg
      role="img"
      aria-label={`贪吃蛇棋盘，蛇头在${position(head)}${apple === null ? '，已满盘' : '，苹果在' + position(apple)}`}
      tabIndex={0}
      className={styles.board}
      viewBox={`0 0 ${extent} ${extent}`}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.focus({ preventScroll: true });
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }}
      onPointerMove={swipe}
      onPointerUp={swipe}
      onLostPointerCapture={() => {
        drag.current = null;
      }}
    >
      <defs>
        <pattern id={pattern} width={2 * cell} height={2 * cell} patternUnits="userSpaceOnUse">
          <rect width={cell} height={cell} fill="var(--color-snake-patch)" />
          <rect x={cell} y={cell} width={cell} height={cell} fill="var(--color-snake-patch)" />
        </pattern>
      </defs>
      <rect width={extent} height={extent} fill={`url(#${pattern})`} />
      {apple !== null && (
        <g transform={`translate(${x(apple)} ${y(apple)})`}>
          <path fill="var(--color-snake-body)" d="M0 -5 Q0 -13 8 -11 Q7 -5 0 -5" />
          <path
            fill="var(--color-snake-apple)"
            stroke="var(--color-snake-peel)"
            strokeWidth="1.4"
            d="M0 -5C-12 -11 -11 10 -3 9Q0 8 3 9C11 10 12 -11 0 -5Z"
          />
          <path
            d="M-5 0 Q-5 -3 -3 -3"
            stroke="var(--color-snake-eye)"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
        </g>
      )}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <polyline points={points} stroke="var(--color-snake-shadow)" strokeWidth="19" />
        <polyline
          points={points}
          stroke="var(--color-snake-body)"
          strokeWidth="16"
          transform="translate(0 -1)"
        />
        <polyline
          points={points}
          stroke="var(--color-snake-spots)"
          strokeWidth="5"
          strokeDasharray={`0 ${cell}`}
          transform="translate(0 -2)"
        />
      </g>
      <g transform={`translate(${x(head)} ${y(head)}) rotate(${rotation[heading(game)]})`}>
        <rect
          x="-11"
          y="-11"
          width="22"
          height="22"
          rx="9"
          fill="var(--color-snake-body)"
          stroke="var(--color-snake-shadow)"
          strokeWidth="1.5"
        />
        {[-5, 5].map((cy) => (
          <g key={cy}>
            <circle cx="3" cy={cy} r="4" fill="var(--color-snake-eye)" />
            <circle cx="4" cy={cy} r="2.4" fill="var(--color-snake-ink)" />
          </g>
        ))}
      </g>
    </svg>
  );
}
