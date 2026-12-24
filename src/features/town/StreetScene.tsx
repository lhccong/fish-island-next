import { useEffect, useMemo, useRef, useState } from 'react';
import type { Town, Point } from '@/domain/town';
import type { streets } from './paths';
import { streetLife } from './walks';
import { townTalk } from './townTalk';
import { roofReports, type Payout } from './earnings';
import styles from './StreetScene.module.css';

type Camera = {
  screen: (p: Point) => { left: number; top: number };
  scale: number;
  size: { width: number; height: number };
};
function Earnings({ town, screen, scale, size }: Camera & { town: Town }) {
  const [popups, show] = useState<Payout[]>([]);
  const [sample] = useState(() => roofReports());
  useEffect(() => {
    function report() {
      const now = Date.now();
      const entries = sample(town, now);
      show((old) => {
        if (!entries.length && (!old.length || now - old[0]!.at < 1750)) return old;
        return old.filter((p) => now - p.at < 1750 && town.sites[p.plot]).concat(entries);
      });
    }
    report();
    const timer = window.setInterval(report, 200);
    return () => window.clearInterval(timer);
  }, [sample, town]);
  return popups.map(({ plot, amount, at }) => {
    const site = town.sites[plot];
    if (!site) return null;
    const { left, top } = screen(site);
    if (left < 0 || left > size.width || top < 0 || top > size.height) return null;
    return (
      <span
        key={plot + '-' + at}
        data-income={plot}
        className={styles.gold}
        style={{
          left: Math.max(25, Math.min(size.width - 25, left)),
          top: Math.max(50, top - 23 * scale),
        }}
      >
        <svg viewBox="0 0 12 12" width="17" height="17" shapeRendering="crispEdges">
          <path fill="#85431c" d="M3 0h6v1h2v2h1v6h-1v2H9v1H3v-1H1V9H0V3h1V1h2z" />
          <path fill="#ffbf1f" d="M3 1h6v1h1v1h1v6h-1v1H9v1H3v-1H2V9H1V3h1V2h1z" />
          <path fill="#fff6a1" d="M3 1h6v1H4v1H3v2H1V3h1V2h1zM5 3h2v5H5z" />
          <path fill="#db7617" d="M7 4h1v5H5V8h2zM3 10h6v1H3z" />
        </svg>
        +{amount}
      </span>
    );
  });
}

type Roads = ReturnType<typeof streets>;
function Workers({
  paths: initial,
  screen,
  scale,
  size,
  news,
}: Camera & { paths: Roads; news: readonly string[] | undefined }) {
  const [paths] = useState(initial);
  const [people, update] = useState<ReturnType<ReturnType<typeof streetLife>>>([]);
  useEffect(() => {
    if (paths.every((p) => p.worker === null)) return;
    const step = streetLife(paths, news);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let last = performance.now(),
      frame = 0;
    function tick(now: number) {
      const delta = now - last;
      if (delta >= (motion.matches ? 250 : 40)) {
        update(step(Math.min(delta, 300) / 1000, motion.matches));
        last = now;
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paths, news]);
  const stopped = people.filter((p) => p.paused).map((p) => screen(p).top);
  return people.map((p) => {
    const { left, top } = screen(p);
    const x = Math.max(70, Math.min(size.width - 70, left));
    const above = Math.min(top, ...stopped) - scale * 24 - 6;
    const below = above < 36;
    return (
      <div key={p.worker}>
        <img
          data-sprite={'person' + p.worker}
          data-paused={
            p.paused || paths.some((lane) => lane.worker === p.worker && lane.points.length === 1)
          }
          alt=""
          className={styles.person}
          style={{ left, top, width: 21 * scale }}
          src={'/assets/town/person' + p.worker + '.png'}
        />
        {p.text && left >= 0 && left <= size.width && top >= 0 && top <= size.height && (
          <span
            className={styles.bubble}
            data-speaker={p.worker}
            data-below={below}
            style={{ left: x, top: below ? Math.max(top, ...stopped) + 10 : above }}
          >
            {p.text}
            <i style={{ left: 'calc(50% + ' + Math.max(-28, Math.min(left - x, 28)) + 'px)' }} />
          </span>
        )}
      </div>
    );
  });
}

export function StreetScene({
  town,
  paths,
  day,
  ...camera
}: Camera & { town: Town; paths: Roads; day: number }) {
  const news = townTalk(town, day);
  const layer = useRef<HTMLDivElement>(null);
  const [active, set] = useState(false);
  useEffect(() => {
    let visible = false;
    const refresh = () => set(visible && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      refresh();
    });
    observer.observe(layer.current!);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  // A collection or rename replaces the snapshot, but should not interrupt a conversation.
  const routeKey = useMemo(() => JSON.stringify(paths.filter((p) => p.worker !== null)), [paths]);

  return (
    <div className={styles.layer} ref={layer} aria-hidden>
      {active && (
        <>
          <Earnings town={town} {...camera} />
          <Workers key={routeKey} paths={paths} news={news} {...camera} />
        </>
      )}
    </div>
  );
}
