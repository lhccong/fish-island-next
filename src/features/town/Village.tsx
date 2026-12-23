import { memo, useEffect, useLayoutEffect, useRef } from 'react';
import { world, type Town, type Point } from '@/domain/town';
import { meadow } from './grass';
import { drawVillage, streets } from './paths';
import styles from './Map.module.css';

function Walker({ points, sprite, delay }: { points: Point[]; sprite: string; delay: number }) {
  const path = points.map(({ x, y }, i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ');
  return (
    <img
      src={'/assets/town/' + sprite + '.png'}
      alt=""
      className={styles.walker}
      data-sprite={sprite}
      style={{
        offsetPath: 'path("' + path + '")',
        animationDuration: Math.max(3, points.length * 0.55) + 's',
        animationDelay: -delay + 's',
      }}
    />
  );
}
export const Village = memo(function Village({
  sites,
  pet,
  paths,
  fences,
}: {
  sites: Town['sites'];
  pet: Town['pet'];
  paths: ReturnType<typeof streets>;
  fences: Town['fences'];
}) {
  const base = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = base.current?.getContext('2d');
    if (ctx) meadow(ctx);
  }, []);
  const ref = useRef<HTMLCanvasElement>(null);

  const route =
    paths.find((p) =>
      pet === 'help'
        ? p.worker !== null
        : pet === 'greet'
          ? sites[p.id]?.kind === 'cafe'
          : sites[p.id]?.kind === 'market',
    ) ?? paths.at(-1);
  const visitors = paths
    .filter((p) => p.worker === null && p.points.length >= 6 && p !== route)
    .slice(0, 4);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    drawVillage(ctx, paths, fences);
  }, [paths, fences]);
  return (
    <>
      <canvas aria-hidden ref={base} width={world.width / 2} height={world.height / 2} />
      <canvas aria-hidden ref={ref} width={world.width / 2} height={world.height / 2} />
      {visitors.map(({ id, points }) => (
        <Walker key={id} points={points} sprite="visitor" delay={id + 2} />
      ))}

      {route ? <Walker points={route.points} sprite="cat" delay={2} /> : null}
    </>
  );
});
