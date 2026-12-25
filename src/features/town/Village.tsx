import { BuildGrid, type GridMode } from './BuildGrid';
import { memo, useContext, useLayoutEffect, useRef, type ReactNode } from 'react';
import { world, type Town, type OrientedPoint, type Point } from '@/domain/town';
import { TownPetContext } from './companion';
import { meadow } from './grass';
import { drawVillage, streets } from './paths';
import styles from './Map.module.css';

function Walker({
  points,
  delay,
  children,
}: {
  points: Point[];
  delay: number;
  children?: ReactNode;
}) {
  const path = points.map(({ x, y }, i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ');
  return (
    <span
      aria-hidden
      className={styles.walker}
      data-sprite={children ? 'pet' : 'visitor'}
      style={{
        offsetPath: 'path("' + path + '")',
        animationDuration: Math.max(3, points.length * 0.55) + 's',
        animationDelay: -delay + 's',
      }}
    >
      {children ?? <img src="/assets/town/visitor.png" alt="" width={18} />}
    </span>
  );
}
export const Village = memo(function Village({
  grid,
  additions,
  projects,
  sites,
  preview,
  pet,
  paths,
  fences,
  roads,
}: {
  additions: Point[] | undefined;
  sites: Town['sites'];
  grid: GridMode | null;
  preview: OrientedPoint | null;
  projects: Town['story']['projects'];
  pet: Town['pet'];
  paths: ReturnType<typeof streets>;
  fences: Town['fences'];
  roads: Town['roads'];
}) {
  const companion = useContext(TownPetContext);
  const walking = paths.filter((p) => p.points.length > 1);
  const route =
    walking.find((p) =>
      pet === 'help'
        ? p.worker !== null
        : pet === 'greet'
          ? sites[p.id]?.kind === 'cafe'
          : sites[p.id]?.kind === 'market',
    ) ??
    walking.at(-1) ??
    paths.at(-1);
  const visitors = paths
    .filter((p) => p.worker === null && p.points.length >= 6 && p !== route)
    .slice(0, 4);
  return (
    <>
      <Terrain sites={sites} preview={preview} grid={grid} roads={roads} fences={fences} />
      {additions && additions.length > 0 && (
        <svg
          className={styles.proposed}
          viewBox={'0 0 ' + world.width + ' ' + world.height}
          role="img"
          aria-label={'预览新增道路 ' + additions.length + ' 格'}
        >
          <path d={additions.map((p) => 'M' + p.x + ' ' + p.y + 'h.1').join('')} />
        </svg>
      )}
      {visitors.map(({ id, points }) => (
        <Walker key={id} points={points} delay={id + 2} />
      ))}

      {route &&
        (['kitten', 'guide'] as const).map((key, i) => {
          if (!projects.includes(key)) return null;
          const start = route.points[0]!;
          const cat = <img alt="" width={20} src="/assets/town/cat.png" />;
          return route.points.length > 1 ? (
            <Walker key={key} points={route.points} delay={i ? 0.7 : 3.5}>
              {i ? undefined : cat}
            </Walker>
          ) : (
            <span
              key={key}
              aria-hidden
              className={styles.rest}
              style={{ left: start.x - (i ? 44 : 30), top: start.y - (i ? 28 : 13) }}
            >
              {i ? <img alt="" width={18} src="/assets/town/visitor.png" /> : cat}
            </span>
          );
        })}
      {route && companion ? (
        route.points.length > 1 ? (
          <Walker points={route.points} delay={2}>
            {companion.walking}
          </Walker>
        ) : (
          <span
            aria-hidden
            className={styles.rest}
            style={{ left: route.points[0]!.x + 12, top: route.points[0]!.y - 13 }}
          >
            {companion.resting}
          </span>
        )
      ) : null}
    </>
  );
});

export const Terrain = memo(function Terrain({
  sites,
  preview = null,
  grid,
  roads,
  fences,
}: {
  sites: readonly (OrientedPoint | null)[];
  preview?: OrientedPoint | null;
  grid?: GridMode | null;
  roads: Point[];
  fences: Town['fences'];
}) {
  const base = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = base.current?.getContext('2d');
    if (ctx) meadow(ctx);
  }, []);
  const ref = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    drawVillage(ctx, roads, fences, [...sites, preview]);
  }, [roads, fences, sites, preview]);
  return (
    <>
      <canvas aria-hidden ref={base} width={world.width / 2} height={world.height / 2} />
      {grid && <BuildGrid mode={grid} />}
      <canvas aria-hidden ref={ref} width={world.width / 2} height={world.height / 2} />
    </>
  );
});
