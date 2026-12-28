import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { Moon, Sun, CloudRain, Wind } from 'lucide-react';
import { center, civilization, orient, type Town, type Point } from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import type { TownLife } from './useSimulation';
import type { streets } from './paths';
import type { useCamera } from './useCamera';
import { Camp } from './Camp';
import styles from './Settlement.module.css';

type Lanes = ReturnType<typeof streets>;
function doorstepWalk(town: Town, lane: Lanes[number], index: number) {
  const site = town.sites[lane.id]!;
  const column = ((index % 4) - 1.5) * 19;
  const row = 44 + (Math.floor(index / 4) % 2) * 15;
  return [-7, 7].map((step) => {
    const offset = orient({ x: column + step, y: row }, site.facing ?? 0);
    return { x: site.x + offset.x, y: site.y + offset.y };
  });
}
function routes(
  town: Town,
  paths: Lanes,
  s: TownLife['state'],
  w: TownLife['work'],
  full: boolean,
) {
  const map = civilization(s.map);
  const camp =
    !town.sites.some(Boolean) && !town.scenery.length && !town.fences.length && !town.roads.length;
  const lanes = paths.filter((path) => path.points.length > 1);
  const villagers = Array.from({ length: s.residents }, (_, i) => {
    const job =
      full || i >= s.residents - w.rest
        ? 3
        : i < w.foragers
          ? 0
          : i < w.foragers + w.cutters
            ? 1
            : 2;
    const kinds = [map.crops, map.timber, map.workshops, map.housing][job]!;
    const suitable = lanes.filter((p) => kinds.includes(town.sites[p.id]!.kind));
    const routes = suitable.length ? suitable : lanes.length ? lanes : paths;
    const target = routes[i % routes.length];
    const origin = target?.points[0] ?? { x: center.x, y: center.y + 20 };
    const end = camp
      ? [{ x: 708, y: 529 }, { x: 866, y: 507 }, { x: 812, y: 524 }, origin][job]!
      : origin;
    const points =
      target?.points.length === 1
        ? doorstepWalk(town, target, Math.floor(i / paths.length))
        : job === 3
          ? [origin]
          : (target?.points ?? [origin, end]);
    return {
      job,
      street: (target?.points.length ?? 0) > 1,
      path: trajectory(points),
      duration: Math.max(4, points.length * 0.78),
    };
  });
  return { camp, villagers };
}
function trajectory(points: Point[]) {
  return 'path("' + points.map(({ x, y }, i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ') + '")';
}

export function Settlement({
  town,
  paths,
  life,
  camera,
}: {
  town: Town;
  paths: Lanes;
  life: TownLife;
  camera: ReturnType<typeof useCamera>;
}) {
  const { state: s, work: w } = life;
  const managing = life.active && life.managing;
  const { camp, villagers } = useMemo(
    () => routes(town, paths, s, w, life.full),
    [town, paths, s, w, life.full],
  );
  const { view, screen } = camera;
  const offset = screen({ x: 0, y: 0 });
  const [follow, track] = useState<number | null>(null);
  const actor = useRef<HTMLSpanElement>(null);
  const move = useEffectEvent(() => {
    const person = actor.current;
    if (document.hidden || !person || !camera.root.current || !person.getClientRects().length)
      return;
    const rect = person.getBoundingClientRect();
    const p = camera.project({ clientX: rect.left + rect.width / 2, clientY: rect.bottom });
    if (Math.hypot(p.x - view.x, p.y - view.y) > 1) camera.centerOn(p);
  });
  useEffect(() => {
    if (follow === null || !managing) return;
    const root = camera.root.current;
    const stop = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('[data-follow-controls]')) return;
      track(null);
    };
    const id = window.setInterval(move, 80);
    root?.addEventListener('pointerdown', stop);
    root?.addEventListener('wheel', stop);
    return () => {
      window.clearInterval(id);
      root?.removeEventListener('pointerdown', stop);
      root?.removeEventListener('wheel', stop);
    };
  }, [follow, camera.root, managing]);
  const Icon = w.weather === '雨' ? CloudRain : w.weather === '海风' ? Wind : w.night ? Moon : Sun;
  return (
    <>
      <div
        className={styles.world}
        aria-hidden
        style={{
          transform:
            'translate(' + offset.left + 'px,' + offset.top + 'px) scale(' + view.scale + ')',
        }}
      >
        {camp && (
          <span className={styles.camp} style={{ left: center.x - 106, top: center.y - 57 }}>
            <Camp />
          </span>
        )}
        {villagers.map(({ job, path, duration, street }, i) => (
          <span
            key={i}
            ref={managing && follow === i ? actor : undefined}
            data-job={job}
            className={styles.worker}
            style={{
              offsetPath: path,
              animationDuration: duration + 's',
              animationDelay: -i * 1.3 + 's',
              marginLeft: street ? ((i % 3) - 1) * 9 : 0,
              marginTop: (i % 4) * 2,
            }}
          >
            <img alt="" width="18" src={'/assets/town/person' + [0, 3, 1, 2][job] + '.png'} />
            {managing && follow === i && <b>{['采粮', '伐木', '加工', '休息'][job]}</b>}
          </span>
        ))}
      </div>
      {managing && (
        <>
          <div
            className={styles.sky}
            aria-hidden
            data-night={w.night}
            data-rain={w.weather === '雨'}
          />
          <div
            className={styles.hud}
            data-follow-controls
            onPointerDown={(e) => e.stopPropagation()}
          >
            <span>
              <Icon size={15} aria-hidden />第 {Math.floor(s.shift / 8) + 1} 天 ·{' '}
              {w.night ? '夜' : '昼'} · {w.weather}
            </span>
            {follow !== null && (
              <Button variant="secondary" onClick={() => track((follow + 1) % villagers.length)}>
                换人
              </Button>
            )}
            <Button variant="secondary" onClick={() => track(follow === null ? 0 : null)}>
              {follow === null ? '跟随居民' : '停止跟随'}
            </Button>
          </div>
        </>
      )}
    </>
  );
}
