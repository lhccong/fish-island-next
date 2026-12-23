import { type Nature } from '@/domain/town';

function Peak() {
  return (
    <svg viewBox="0 0 62 45" shapeRendering="crispEdges">
      <ellipse cx="31" cy="39" rx="30" ry="4" fill="#617f3880" />
      <path fill="#51413f" d="M0 39 17 12l4 4L32 0l11 18 4-7 15 29H0Z" />
      <path fill="#ae8970" d="M1 38 17 14l14 24h-30M30 38 47 13l14 25H30" />
      <path fill="#785e54" d="M17 14v15l-4 9h18zm30-1-2 15 3 10h13z" />
      <path fill="#fff3d3" d="M8 27l9-13 6 10-5-2-1 6-4-5zm31-2 8-12 6 11-5-4-2 7-3-5z" />
      <path fill="#624c48" d="M10 39 32 0l22 39z" />
      <path fill="#c3a17e" d="M12 37 32 2l20 35z" />
      <path fill="#856657" d="M32 2l20 35H30l2-9-4-4 6-11z" />
      <path fill="#a48068" d="M36 10l14 26h-5l-5-9v6l-4-8 3-5z" />
      <path fill="#f5dab1" d="m18 32 10-22-2 15-4 4 1-5z" />
      <path fill="#fff9e7" d="M20 23 32 2l11 20-6-3-3 4-4-8-6 10 1-5z" />
      <path fill="#ddd7d0" d="m32 2 11 20-6-3-3 4-2-5 2-5z" />
      <path fill="#594842" d="m13 41 5-7 6 7zm19 3 8-11 8 11zm-8-5h4v3h-4z" />
      <path fill="#ab907a" d="m14 40 4-5 4 5zm20 3 6-9 6 9z" />
    </svg>
  );
}
function Lake() {
  return (
    <svg viewBox="0 0 77 59" shapeRendering="crispEdges">
      {[
        '#8f9b43',
        '#d7ae64',
        '#f6d689',
        '#fff0ab',
        '#b1f2dd',
        '#74d6d2',
        '#57b7cf',
        '#419bc5',
        '#377fb7',
      ].map((fill, i) => {
        const s = 1 - [0, 0.026, 0.06, 0.13, 0.16, 0.21, 0.28, 0.42, 0.59][i]!;
        return (
          <path
            key={fill}
            fill={fill}
            transform={'translate(38 30) scale(' + s + ') translate(-38 -30)'}
            d="M1 32 3 22 12 13 17 12 27 4 40 1 49 4 55 9 68 13 73 20 76 30 72 40 64 44 60 51 53 55 39 58 32 55 21 55 11 50 8 43 3 41Z"
          />
        );
      })}
      <path
        fill="#baf5e8"
        d="M17 23h6v1h-6zm12 17h4v1h-4zm14-22h6v1h-6zm5 18h8v1h-8zm12-11h3v1h-3zM27 27h4v1h-4z"
      />
      <path fill="#78ccd8" d="M31 28h4v1h-4zm14 2h4v1h-4zm-6 13h6v1h-6zm-17-8h4v1h-4z" />
      <path fill="#537736" d="M6 41v-6l2 4v-8h1v8l3-4-2 7zm56 7v-5l2 3v-7h1v7l4-4-2 6z" />
      <path fill="#945536" d="M8 30h2v4H8zm56 8h2v4h-2z" />
    </svg>
  );
}
function Wheat() {
  return (
    <svg viewBox="0 0 43 36" shapeRendering="crispEdges">
      <path fill="#70472f" d="M1 3h41v31H1z" />
      <path fill="#ca8239" d="M2 4h39v27H2z" />
      {Array.from({ length: 65 }, (_, i) => (
        <g
          key={i}
          transform={'translate(' + ((i % 13) * 3 + 3) + ' ' + (Math.floor(i / 13) * 6 + 2) + ')'}
        >
          <path fill="#773a24" d="M0 1h2v7H0z" />
          <path fill="#ffe17c" d="M0 0h1v6H0zM-1 1h3v2h-3z" />
          <path fill="#e89b30" d="M1 2h1v4H1zM-1 3h2v1h-2z" />
        </g>
      ))}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i} transform={'translate(' + (1 + i * 8) + ' 0)'}>
          <path fill="#5a3928" d="M-1 0h3v7h-3zm0 28h3v8h-3z" />
          <path fill="#eda768" d="M0 1h1v5H0zm0 28h1v6H0z" />
        </g>
      ))}
    </svg>
  );
}
export function Sprite({ kind }: { kind: Nature }) {
  if (kind === 'peak') return <Peak />;
  if (kind === 'lake') return <Lake />;
  if (kind === 'wheat') return <Wheat />;
  const index = { oak: 0, pine: 4, maple: 3 }[kind];
  return (
    <svg viewBox="0 0 24 28">
      <svg width="24" height="28" overflow="hidden">
        <image x={-index * 24} href="/assets/town/trees.png" width="144" height="28" />
      </svg>
    </svg>
  );
}
