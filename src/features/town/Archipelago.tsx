import { Anchor, CloudLightning, Waves } from 'lucide-react';
import { civilization, trades, type Command, type Voyage } from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import type { TownLife } from './useSimulation';
import styles from './Archipelago.module.css';

type SeaProps = { life: TownLife; selected: number };
const ports = [
  [94, 87],
  [305, 87],
  [200, 229],
] as const;
const buildings = ['farm', 'mill', 'market'] as const;
function Island({ x, y, id, life }: { x: number; y: number; id: number; life: TownLife }) {
  const port = life.state.islands.ports[id];
  const closed = life.work.network.routes[id]!.closed;
  const trade = port?.trade ?? id;
  const stage = port && port.people >= 6;
  return (
    <g transform={'translate(' + x + ' ' + y + ')'} shapeRendering="crispEdges">
      <path
        fill="#91e7d9"
        d="M-59 -12h11v-14h20v-6h50v4h17v8h14v8h9v19h-9v9h-18v6h-65v-4h-19v-7h-10z"
      />
      <path
        fill="#d69d53"
        d="M-55 -11h10v-11h18v-6h48v4h16v7h12v8h9v13h-9v9h-18v5h-60v-4h-16v-6h-10z"
      />
      <path
        fill="#ffe499"
        d="M-55 -14h10v-11h18v-6h48v4h16v7h12v8h9v13h-9v9h-18v5h-60v-4h-16v-6h-10z"
      />
      <path fill="#70a840" d="M-49 -14h10v-9h16v-5h38v4h15v5h11v6h7v13h-15v6h-62v-5h-12v-6h-8z" />
      <path fill="#abd560" d="M-47 -16h10v-8h14v-5h38v4h15v5h11v6h7v9h-15v6h-62v-4h-12v-7h-6z" />
      {[-33, 30].map((v, i) => (
        <g key={v} transform={'translate(' + v + ' ' + (i ? -12 : -15) + ')'}>
          <path fill="#86532f" d="M-1 -1h3v8h-3z" />
          <path fill="#23795a" d="M-3 -18h6v5h3v6h3v9H-8v-9h2v-6h3z" />
          <path fill="#54af56" d="M-3 -17h5v6h2v5h-9v-6h2zM-6 -5h8v4h-8z" />
        </g>
      ))}
      {port && (
        <>
          <path fill="#b67442" d="M-3 2h7v16h-7z" />
          <image
            href={'/assets/town/' + buildings[trade] + '.png'}
            x="-21"
            y="-45"
            width="42"
            height="42"
          />
          {stage && <image href="/assets/town/inn.png" x="12" y="-33" width="32" height="32" />}
          <image
            href={'/assets/town/person' + [0, 3, 1][trade] + '.png'}
            x="-17"
            y="-11"
            width="11"
            height="14"
          />
          {port.people >= 4 && (
            <image href="/assets/town/visitor.png" x="7" y="-12" width="11" height="14" />
          )}
          {port.people >= 9 && (
            <image href="/assets/town/cafe.png" x="-39" y="-30" width="29" height="29" />
          )}
        </>
      )}
      {!port && <path fill="#cc633a" d="M-2 -28h2v3h12v8H0V-4H-2z" />}
      {closed && (
        <g transform="translate(20 -51)">
          <path fill="#506682" d="M0 0h6v-6h13v5h6v4h4v8H-5V5h5z" />
          <path fill="#ffdf69" d="M9 7h7l-4 6h5L5 26l4-10H4z" />
        </g>
      )}
    </g>
  );
}

export function SeaMap({ life, selected, select }: SeaProps & { select: (i: number) => void }) {
  const s = life.state;
  const map = civilization(s.map);
  return (
    <div className={styles.chart} role="group" aria-label="近海航线">
      <div className={styles.ocean}>
        <svg viewBox="0 0 400 300" aria-hidden>
          <defs>
            <pattern id="coastal-ripple" width="53" height="32" patternUnits="userSpaceOnUse">
              <path fill="#7dd8e6" d="M2 7h6v2h7v-2h3v3H2zM35 24h8v1h-8z" />
            </pattern>
          </defs>
          <rect width="400" height="300" fill="url(#coastal-ripple)" opacity=".62" />
          {ports.map(([x, y], i) => {
            const open = s.islands.ports[i] && !life.work.network.routes[i]!.closed;
            return (
              <g key={i}>
                <path
                  d={'M200 141L' + x + ' ' + y}
                  stroke={open ? '#fff8d4' : '#267f9b'}
                  strokeWidth="2"
                  strokeDasharray="4 5"
                />
                {open && life.active && !life.full && (
                  <g
                    className={styles.boat}
                    style={{
                      offsetPath: 'path("M200 141L' + x + ' ' + y + '")',
                      animationDelay: -i * 1.8 + 's',
                    }}
                  >
                    <path d="M-8 -2h16L5 2H-5z" fill="#80472b" />
                    <path d="M-6 -3L0 -15V-3zM1 -11L6 -3H1z" fill="#fff6c9" />
                  </g>
                )}
                <Island x={x} y={y} id={i} life={life} />
              </g>
            );
          })}
          <path d="M173 132h10v-6h35v6h10v13h-9v6h-37v-6h-9z" fill="#ffe2a0" />
          <image href="/assets/town/inn.png" x="182" y="108" width="36" height="36" />
          <path fill="#c27c44" d="M196 140h8v15h-8z" />
        </svg>
        {ports.map(([x, y], i) => (
          <Button
            key={i}
            className={styles.pin}
            style={{ left: x / 4 + '%', top: (y + 18) / 3 + '%' }}
            variant={selected === i ? 'primary' : 'secondary'}
            aria-pressed={selected === i}
            onClick={() => select(i)}
          >
            {map.islands[i]!.name}
            {s.islands.ports[i] ? ' · ' + s.islands.ports[i]!.people + '人' : ''}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function IslandCouncil({
  life,
  selected: i,
  busy,
  submit,
}: SeaProps & { busy: boolean; submit: (cmd: Command) => Promise<boolean> }) {
  const {
    state: s,
    work: { network },
    active,
    full,
  } = life;
  const map = civilization(s.map);
  const site = map.islands[i]!;
  const { ports, tide } = s.islands;
  const port = ports[i];
  const lane = network.routes[i]!;
  const send = (action: Voyage['action']) => void submit({ type: 'voyage', island: i, action });
  const storm = map.islands[network.storm]!;
  return (
    <section className={styles.council} aria-label="群岛议事">
      <h3>
        {site.name}
        <span>
          <Waves size={16} aria-hidden />
          潮能 {tide} / 6
        </span>
      </h3>
      <p>
        {port
          ? trades[port.trade] +
            ' · ' +
            port.people +
            ' 人 · ' +
            (lane.closed ? '风暴停航' : port.guard ? '护航剩 ' + port.guard + ' 班' : '正常通航')
          : '未开拓 · 派两位居民登岛'}
      </p>
      <div className={styles.report}>
        <strong>
          {port
            ? active && !full
              ? '每班送回 ' + lane.count + ' ' + map.materials[port.trade]
              : '暂停运输'
            : '选择开拓产业'}
        </strong>
        <p>
          适宜{trades[site.best]}，每班多产 1 份 · {port ? '改业用 8 木' : '开拓用 2 潮能'}
        </p>
      </div>
      {!active ? (
        <div className={styles.actions}>
          <Button disabled={busy} onClick={() => void submit({ type: 'policy', policy: 'trade' })}>
            启动贸易
          </Button>
        </div>
      ) : (
        <>
          <div className={styles.actions}>
            {(['farm', 'log', 'ship'] as const).map((key, j) => (
              <Button
                key={key}
                aria-pressed={port?.trade === j}
                disabled={busy || (port ? port.trade !== j && s.wood < 8 : tide < 2)}
                variant={port?.trade === j ? 'primary' : 'secondary'}
                onClick={() => {
                  if (port?.trade !== j) send(key);
                }}
              >
                {trades[j]}
              </Button>
            ))}
          </div>
          {port && (
            <>
              <p>
                库存 {s.food} 粮 · {s.wood} 木
              </p>
              <div className={styles.actions}>
                <Button
                  variant="secondary"
                  disabled={busy || port.people >= 10 || s.food < 6 || s.wood < 4}
                  onClick={() => send('supply')}
                >
                  增援 1 人
                </Button>
                <Button disabled={busy || !!port.guard || tide < 2} onClick={() => send('escort')}>
                  护航 4 班
                </Button>
              </div>
              <small>增援用 6 粮 4 木，护航用 2 潮能，免风暴且产出翻倍。</small>
            </>
          )}
        </>
      )}
      {full && <p>金库已满，收取后复航</p>}
      <div className={styles.report}>
        <strong>
          <CloudLightning size={16} aria-hidden />
          {storm.name}
          {network.turns > 0
            ? ' · ' + network.turns + ' 班后有风暴'
            : ' · 风暴还剩 ' + (network.turns + 2) + ' 班'}
        </strong>
        <p>每 2 班恢复 1 潮能。通航满 4 班迁入 1 人，每岛最多 10 人。</p>
      </div>
      <strong>
        <Anchor size={16} aria-hidden />
        {network.league
          ? '三岛联运 · 出口位 +3'
          : '三岛联运 · ' + ports.filter((p) => p && p.people >= 6).length + ' / 3'}
      </strong>
      {!network.league && <p>三个聚落各有 6 人且产业各异，主镇每班增加 3 个出口位。</p>}
    </section>
  );
}
