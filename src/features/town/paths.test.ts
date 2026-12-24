import { expect, it } from 'vitest';
import { changeTown, originalTown, roadLine, roadKey } from '@/domain/town';
import { doorstep, streets } from './paths';

it('店门口的短接道只连正前方一格内的路，偏离网格时也能接到路端', () => {
  const shop = { x: 697, y: 433 };
  const road = { x: 708, y: 480 };
  const entry = doorstep(shop, [road]);
  expect(entry).toEqual({ x: 348, top: 227, bottom: 240, end: 354 });
  expect(doorstep(shop, [])).toBeNull();
  expect(doorstep(shop, [{ ...road, y: 504 }])).toBeNull();
  expect(doorstep(shop, [{ ...road, x: 684 }])).toBeNull();
  expect(doorstep(shop, [{ ...road, y: 384 }])).toBeNull();
  expect(doorstep({ ...shop, y: 450 }, [road])).toBeNull();
});

it('没有路时员工留在门前，搬家不生成道路', () => {
  expect(streets([])).toEqual([]);
  const town = originalTown(0);
  expect(streets(town.sites).every((s) => s.points.length === 1)).toBe(true);
  const moved = changeTown(town, { type: 'move', plot: 0, to: { x: 245, y: 308 } }, 0);
  expect(streets(moved.sites).find((p) => p.worker === 0)?.points).toEqual([{ x: 245, y: 339 }]);
  expect(moved.roads).toEqual([]);
});
it('沿玩家铺设的环路、岔路走动，断路后不会跨越空地', () => {
  const town = originalTown(0);
  const a = { x: 636, y: 432 },
    b = { x: 708, y: 504 };
  const roads = [
    ...roadLine(a, { ...a, y: b.y }),
    ...roadLine({ ...a, y: b.y }, b).slice(1),
    ...roadLine(a, { ...b, y: a.y }).slice(1),
    ...roadLine({ ...b, y: a.y }, b).slice(1, -1),
    { x: 732, y: 504 },
  ];
  const path = streets(town.sites, roads).find((p) => p.worker === 0)!;
  expect(path.points[0]).toEqual(a);
  expect(path.points.at(-1)).toEqual(b);
  expect(path.points.every((p) => roads.includes(p))).toBe(true);
  expect(new Set(path.points)).toEqual(new Set(roads));
  const broken = roads.filter((p) => p.x !== 660);
  const lane = streets(town.sites, broken).find((p) => p.worker === 0)!;
  expect(lane.points.every((p) => p.x === 636)).toBe(true);
  expect(new Set(lane.points.map(roadKey)).size).toEqual(lane.points.length);
});

it('积水封住拐角时不能抄近路穿过草地，恢复后能走完整条路', () => {
  const site = { ...originalTown(0).sites[0]!, x: 636, y: 396 };
  const start = { x: 636, y: 432 };
  const corner = { x: 660, y: 432 };
  const end = { x: 660, y: 456 };
  const roads = [start, corner, end];
  expect(streets([site], roads, { ...corner })[0]!.points).toEqual([start]);
  expect(streets([site], roads)[0]!.points).toEqual(roads);
  expect(streets([site], [start, end])[0]!.points).toEqual([start, end]);
});

it('单店游客也会走遍相连的路段，包括闭环的最后一段，不会跳到孤立道路', () => {
  const site = { ...originalTown(0).sites[0]!, x: 636, y: 396, worker: null };
  const ring = [
    { x: 636, y: 432 },
    { x: 660, y: 432 },
    { x: 660, y: 456 },
    { x: 636, y: 456 },
  ];
  const roads = [...ring, { x: 612, y: 432 }, { x: 732, y: 432 }];
  const { points } = streets([site], roads)[0]!;
  const edges = points
    .slice(1)
    .map((p, i) => [roads.indexOf(points[i]!), roads.indexOf(p)].sort().join('-'));
  expect(new Set(edges)).toEqual(new Set(['0-1', '1-2', '2-3', '0-3', '0-4']));
});
