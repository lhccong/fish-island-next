import styles from './Map.module.css';
import type { Facing, Kind } from '@/domain/town';

// Pixel-art roof tiles, trim and shadows for the side and rear elevations.
const roofs = {
  farm: ['#b84932', '#ff8350', '#ffe49a'],
  bakery: ['#b44827', '#ed7233', '#ffd876'],
  cafe: ['#ae3650', '#f86675', '#ffce98'],
  inn: ['#216192', '#27add4', '#a2faff'],
  factory: ['#333966', '#5668ab', '#8dcef8'],
  market: ['#327447', '#70bc47', '#e5f879'],
  mill: ['#844021', '#d57f29', '#ffd36a'],
} as const;

function WindowPane({ x, y }: { x: number; y: number }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <path fill="#602c2f" d="M0 0h5v5H0z" />
      <path fill="#63bde4" d="M1 1h3v3H1z" />
      <path fill="#fff6bd" d="M1 1h2v1H1zM0 5h5v1H0z" />
      <path fill="#994827" d="M-1 5h1v1h-1zM5 5h1v1H5z" />
    </g>
  );
}
function Garden({ rear }: { rear: boolean }) {
  return (
    <>
      <path fill="#3c782b" d="M3 14h25v13H3zM7 27h17v2H7z" />
      <path fill="#f7cf80" d={rear ? 'M14 2h4v16h-4z' : 'M0 14h17v5H0z'} />
      {(rear
        ? [
            [7, 15],
            [24, 15],
          ]
        : [
            [11, 7],
            [24, 15],
          ]
      ).map(([x, y], i) => (
        <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
          <path fill="#72362e" d="M-1 0h3v9h-3zM-6 -3h2v-3h8v3h2v7H4v2h-8V4h-2z" />
          <path fill="#d76127" d="M-5 -3h2v-2h6v2h2v6H3v1h-6V3h-2z" />
          <path fill="#ffb347" d="M-4 -3h2v-2h4v2h1v3h-7z" />
          <path fill="#fff390" d="M-3 -3h2v1h-2z" />
        </g>
      ))}
      <path fill="#735145" d="M9 22h2v-2h10v2h2v4h-2v1H11v-1H9z" />
      <path fill="#ffedb5" d="M10 22h12v3H10zM13 14h6v2h-6zM15 15h2v9h-2z" />
      <path fill="#42cce6" d="M11 22h10v2H11zM12 14h2v7h-2zM18 14h2v7h-2zM15 9h2v5h-2z" />
      <path fill="#fff" d="M11 22h4v1h-4zM12 13h8v1h-8zM15 8h1v2h-1z" />
    </>
  );
}

function Elevation({ kind, rear }: { kind: Exclude<Kind, 'garden'>; rear: boolean }) {
  const [dark, tile, light] = roofs[kind];
  const tall = kind === 'inn';
  return (
    <>
      {kind === 'factory' ? (
        <path fill="#b34c37" stroke="#512a32" d="M14 14V3h4v11zM21 14V5h4v9z" />
      ) : (
        <path fill="#bd5b39" stroke="#592f32" d="M7 14V6H6V4h6v2h-1v8z" />
      )}
      <path fill="#512837" d="M5 11h22v17H5z" />
      <path fill="#f3ac66" d="M6 12h20v15H6z" />
      <path fill="#fff0b9" d="M7 14h18v11H7z" />
      <path fill="#a05436" d="M6 24h20v2H6zM6 14h2v13H6zM24 14h2v13h-2z" />
      <g transform={tall ? 'translate(0 -4)' : undefined}>
        <path fill="#532833" d="M7 7h18v2h1v2h1v2h1v2h2v3H2v-3h2v-2h1v-2h1V9h1z" />
        <path fill={dark} d="M8 8h16v2h1v2h1v2h1v2h1v1H4v-1h1v-2h1v-2h1v-2h1z" />
        <path fill={tile} d="M8 8h16v2H8zM7 11h18v2H7zM5 14h22v2H5z" />
        <path fill={light} d="M8 8h16v1H8zM7 11h12v1H7zM5 14h9v1H5zM19 14h6v1h-6z" />
        {!rear && (
          <>
            <path fill="#723331" d="M10 7h2v2h-1v3h-1v3H9v2H8v1H2v-3h2v-3h2V9h2V7z" />
            <path fill="#ffd88c" d="M9 9h1v2H9v3H8v3H4v-2h2v-3h2v-2h1z" />
          </>
        )}
      </g>
      {tall && (
        <>
          <WindowPane x={10} y={14} />
          <WindowPane x={18} y={14} />
        </>
      )}
      <WindowPane x={rear ? 9 : 11} y={tall ? 21 : 19} />
      <WindowPane x={19} y={tall ? 21 : 19} />
      {!rear && (
        <>
          <path fill="#592934" d="M4 17h6v10H4z" />
          <path fill="#bc6032" d="M5 18h4v8H5z" />
          <path fill="#79e1eb" d="M5 18h4v3H5z" />
          <path fill="#ffdd8e" d="M2 26h8v2H2zM8 23h1v1H8z" />
          <path fill={dark} d="M2 16h9v3H2z" />
          <path fill={light} d="M3 16h7v1H3z" />
        </>
      )}
      {kind === 'market' && (
        <path fill="#e8593b" d="M9 18h16v2H9zM10 20h3v1h-3zM16 20h3v1h-3zM22 20h3v1h-3z" />
      )}
      {kind === 'mill' && (
        <path fill="#94472a" stroke="#592934" d="M17 24h12v2H17zM15 26h13v2H15z" />
      )}
      {kind === 'farm' && (
        <g transform={rear ? 'translate(16 6)' : 'translate(5 12)'}>
          <path
            fill="#fff2c9"
            stroke="#763527"
            d={rear ? 'M-5 -4h3l7 7H2zM-5 3l7-7h3l-7 7z' : 'M0 -10h2v8H1v4h1v8H0V3h-1v-5h1z'}
          />
          <path fill="#b64624" d="M-1 -1h3v3h-3z" />
        </g>
      )}
      <path fill="#50863c" d="M24 28v-3h2v-2h2v2h2v3zM3 28v-2h2v2z" />
      <path fill="#ffce45" d="M27 24h1v2h-1zM25 26h1v1h-1z" />
    </>
  );
}

export function BuildingArt({
  kind,
  facing = 0,
  marker = false,
}: {
  kind: Kind;
  facing?: Facing | undefined;
  marker?: boolean;
}) {
  return (
    <>
      {!facing ? (
        <img alt="" data-facing="0" src={'/assets/town/' + kind + '.png'} />
      ) : (
        <svg
          width="60"
          height="60"
          aria-hidden
          data-facing={facing}
          viewBox="0 0 32 32"
          shapeRendering="crispEdges"
        >
          <g transform={facing === 3 ? 'translate(32 0) scale(-1 1)' : undefined}>
            <path fill="#537833" opacity=".65" d="M2 26h28v2H2zM6 28h20v1H6z" />
            {kind === 'garden' ? (
              <Garden rear={facing === 2} />
            ) : (
              <Elevation kind={kind} rear={facing === 2} />
            )}
          </g>
        </svg>
      )}
      {marker && (
        <span
          aria-hidden
          className={styles.direction}
          style={{ transform: 'rotate(' + facing * 90 + 'deg)' }}
        />
      )}
    </>
  );
}
