import { expect, it } from 'vitest';
import { changeTown, originalTown as startTown, overlaps, dock } from '@/domain/town';
import { streets } from './paths';

it('空镇没有街道，街道从房门逐步连通并绕开自定义湖泊', () => {
  expect(streets([])).toEqual([]);
  const town = startTown(0);
  const lake = { x: 780, y: 300, kind: 'lake' } as const;
  const paths = streets(town.sites, [lake]);
  expect(paths).toHaveLength(town.sites.filter(Boolean).length);
  const network = [dock];
  for (const path of paths) {
    expect(path.points[0]?.x).toEqual(town.sites[path.id]?.x);
    expect(network).toContainEqual(path.points.at(-1));
    expect(path.points.every((p) => !overlaps(p, 0, 0, lake))).toBe(true);
    network.push(...path.points);
  }
});
it('自由搬迁后从新门口通向村落，员工仍跟随建筑', () => {
  const moved = changeTown(startTown(0), { type: 'move', plot: 0, to: { x: 245, y: 308 } }, 0);
  const lane = streets(moved.sites).find((p) => p.worker === 0);
  expect(lane?.points[0]).toEqual({ x: 245, y: 327 });
  expect(lane?.points.length).toBeGreaterThan(1);
});
