// Original pixel fish. Shape, dorsal fin and markings vary by species.
const palettes = [
  ['#3f7ba1', '#9ce3ed', '#618ea2'],
  ['#548772', '#b0dfc7', '#ffc652'],
  ['#da7830', '#ffe283', '#ec9f35'],
  ['#294b84', '#64abbc', '#274865'],
  ['#8293ae', '#e0f8ff', '#bbcada'],
  ['#3a505d', '#849aa6', '#516883'],
  ['#48796c', '#b4d1ab', '#719b84'],
  ['#a14d35', '#f4ab67', '#9c442c'],
  ['#1f4e77', '#64afc4', '#ffca30'],
  ['#284679', '#5da7df', '#4062a4'],
] as const;

export function FishSprite({ kind, hidden = false }: { kind: number; hidden?: boolean }) {
  const [back, scales, fin] = palettes[kind]!;
  const deep = kind === 4 || kind === 5;
  const tall = kind >= 8;
  return (
    <svg aria-hidden="true" viewBox="0 0 44 24" shapeRendering="crispEdges">
      <g fill={hidden ? 'currentColor' : fin}>
        <path d={tall ? 'M32 11l8-10h2l-3 10 3 11h-2l-8-9z' : 'M32 11l8-5h2l-2 6 2 6h-2l-8-5z'} />
        <path d={kind === 9 ? 'M12 10L22 0h3l4 9z' : 'M14 9l5-6h5l2 6z'} />
        <path d="M20 16l6 5 1-5z" />
      </g>
      {kind === 9 && <path fill={hidden ? 'currentColor' : back} d="M0 12h11v2z" />}
      <g transform={deep ? 'translate(0 -6) scale(1 1.5)' : undefined}>
        <path
          fill={hidden ? 'currentColor' : back}
          d="M6 11h2V9h3V7h5V6h9v1h4v2h3v1h3v5h-5v2h-5v1H13v-1H9v-2H6z"
        />
        {!hidden && (
          <>
            <path fill={scales} d="M7 12h2v-2h4V9h12v1h4v1h5v3h-5v2h-5v1H13v-1H9v-2H7z" />
            <path fill="#fff4cc" d="M10 15h11v-1h8v1h-4v1h-3v1h-9v-1h-3z" />
            {(kind === 3 || kind === 5) && (
              <path fill={back} d="M18 8h2v5h-2zM23 8h2v4h-2zM28 9h2v3h-2z" />
            )}
            {(kind === 6 || kind === 7) && (
              <path fill={back} d="M18 9h2v2h-2zM24 11h2v2h-2zM28 9h2v2h-2zM21 7h2v2h-2z" />
            )}
            <path fill={fin} d="M15 12h7v3h-4z" />
            <path fill="#fbffff" d="M9 10h4v4H9z" />
            <path fill="#1d2c3d" d="M9 11h3v2H9z" />
          </>
        )}
      </g>
    </svg>
  );
}
