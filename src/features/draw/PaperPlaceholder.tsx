import styles from './PaperPlaceholder.module.css';

const flourish = 'M26 81 C54 37 97 29 74 62 C43 106 125 27 107 59 Q93 85 139 64';

export function PaperPlaceholder({ label }: { label: string }) {
  return (
    <div className={styles.placeholder}>
      <svg
        viewBox="0 0 208 106"
        aria-hidden="true"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M54 89 Q107 79 148 86" stroke="var(--color-draw-gold)" strokeWidth="5" />
        <path
          className={styles.line}
          d={flourish}
          pathLength="1"
          stroke="var(--color-draw-cobalt)"
          strokeWidth="7"
        />
        <g className={styles.pen} style={{ offsetPath: `path('${flourish}')` }}>
          <g transform="rotate(-48)" stroke="var(--color-draw-ink)" strokeWidth="2.5">
            <path d="M0 0 14 -9H65Q72 -9 72 -2V2Q72 9 65 9H14Z" fill="var(--color-draw-paper)" />
            <path d="M14 -9H55V9H14L18 0Z" fill="var(--color-draw-gold)" />
            <path d="M60 -9H66Q72 -9 72 -3V3Q72 9 66 9H60Z" fill="var(--color-draw-coral)" />
            <path d="M18 0H55M1 0 7 -3V3Z" fill="var(--color-draw-ink)" />
          </g>
        </g>
        <g className={styles.sparks}>
          <path
            d="M36 19Q38 31 48 32Q38 33 36 45Q34 33 24 32Q34 31 36 19"
            fill="var(--color-draw-coral)"
          />
          <path
            d="M174 60Q176 70 185 71Q176 72 174 82Q172 72 163 71Q172 70 174 60"
            fill="var(--color-draw-aqua)"
          />
          <circle cx="121" cy="25" r="4" fill="var(--color-draw-gold)" />
        </g>
      </svg>
      {label}
    </div>
  );
}
