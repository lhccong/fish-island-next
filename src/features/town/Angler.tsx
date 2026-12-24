import styles from './Fishing.module.css';

// Pixel illustration shared by the pier marker and the fishing scene.
export function Angler({ pulling = false }: { pulling?: boolean }) {
  return (
    <svg
      className={styles.angler}
      viewBox="0 0 52 36"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <ellipse cx="12" cy="30" rx="11" ry="2" fill="#452d3c" opacity=".42" />
      <path fill="#382839" d="M6 12h14v7h-2v2h3v4h-3v2h2v3H5v-4H3v-5h2v-3H4v-5h2z" />
      <path fill="#21496b" d="M6 22h11v4h-4v2H7z" />
      <path fill="#397ca1" d="M7 19h9v4H7zM6 24h4v2H6z" />
      <path fill="#f8e2b5" d="M9 12h10v5h-2v2h-6v-2H9zM15 21h5v2h-5z" />
      <path fill="#e28b58" d="M8 14h3v3H8zM15 16h3v1h-3z" />
      <path fill="#2d2538" d="M16 13h2v3h-2zM6 12h6v2h-2v2H6z" />
      <path fill="#f7f4d6" d="M11 16h3v2h5v2h-2v1h-4v-2h-2z" />
      <path fill="#be432a" d="M5 18h6v2H5zM7 20h2v4H7z" />
      <path fill="#4c3028" d="M1 10h3V8h2V5h2V3h9v2h2v3h2v2h3v3H1z" />
      <path fill="#d78b39" d="M3 10h3V8h1V6h2V4h7v2h2v3h2v1h2v2H3z" />
      <path fill="#ffe38a" d="M8 6h2V5h5v2H8zM4 10h16v1H4z" />
      <path fill="#ba4531" d="M6 8h13v2H6z" />
      <path fill="#412637" d="M16 25l8-8 1 1-8 9z" />
      <path
        d={pulling ? 'M20 22 Q30 -2 43 4' : 'M20 22 Q37 4 46 9'}
        stroke="#503229"
        strokeWidth="2"
        fill="none"
      />
      <path
        d={pulling ? 'M43 4L46 29' : 'M46 9V29'}
        stroke="#fff6cc"
        strokeWidth=".7"
        fill="none"
      />
      <g className={styles.float}>
        <path d="M40 31h4v1h-4zM48 31h4v1h-4zM43 33h6v1h-6z" fill="#a6ecf9" />
        <path fill="#ff5840" d="M45 26h2v2h1v2h-4v-2h1z" />
        <path fill="#fff8dc" d="M44 30h4v2h-4z" />
      </g>
    </svg>
  );
}
