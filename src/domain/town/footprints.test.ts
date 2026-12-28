import { expect, it } from 'vitest';
import {
  buildingSnap,
  changeTown,
  decorError,
  decorSnap,
  fenceError,
  obstruction,
  planRoads,
  roadBlock,
  roadError,
  startTown,
  type Point,
} from './index';

const cells = [732, 756, 780, 804].flatMap((x) => [432, 456, 480, 504].map((y) => ({ x, y })));
const at = buildingSnap({ x: 765, y: 470 });

it.each(['oak', 'pine', 'maple'] as const)('%s 只占一格，相邻格可铺路、种树、贴边建房', (kind) => {
  const tree = { ...decorSnap({ x: 736, y: 451 }, kind), kind };
  const town = changeTown(startTown(0), { type: 'landscape', index: null, item: tree }, 0);
  expect(cells.filter((p) => roadBlock(town, p))).toEqual([{ x: 732, y: 456 }]);
  expect(cells.filter((p) => decorError(town, { ...p, kind }))).toEqual([{ x: 732, y: 456 }]);
  expect(obstruction([], at, -1, [], town.scenery)).toBeNull();
  expect(obstruction([], { ...at, x: 744 }, -1, [], town.scenery)).toBeTruthy();
  expect(decorError(town, tree, 0)).toBeNull();
});

it.each([0, 1, 2, 3] as const)('朝向 %i 只占四格，四边可紧贴道路和树木', (facing) => {
  const town = changeTown(startTown(0), { type: 'build', kind: 'farm', at, facing }, 0);
  const blocked: Point[] = [
    { x: 756, y: 456 },
    { x: 756, y: 480 },
    { x: 780, y: 456 },
    { x: 780, y: 480 },
  ];
  expect(at).toEqual({ x: 768, y: 468 });
  expect(cells.filter((p) => roadBlock(town, p))).toEqual(blocked);
  expect(cells.filter((p) => decorError(town, { ...p, kind: 'pine' }))).toEqual(blocked);
  expect(cells.filter((p) => obstruction([], at, -1, [], [], [p]))).toEqual(blocked);
  const plan = planRoads(town, []);
  expect(plan.unreachable).toEqual([]);
  expect(roadError(town, plan.added)).toBeNull();
  expect(obstruction(town.sites, { ...at, x: 816 })).toBeNull();
  expect(obstruction(town.sites, { ...at, y: 516 })).toBeNull();
  expect(obstruction(town.sites, { ...at, x: 792 })).toBeTruthy();
  const fence = { x: 744, y: 456, axis: 'y', style: 'wood' } as const;
  expect(fenceError(town.sites, [fence], [{ x: 732, y: 456, kind: 'oak' }])).toBeNull();
  expect(fenceError(town.sites, [{ ...fence, x: 768 }])).toBeTruthy();
});

it('旧档保留自由落点及南侧已有道路，大型景观继续自由摆放', () => {
  const old = { x: 771, y: 452 };
  const town = changeTown(startTown(0), { type: 'build', kind: 'farm', at: old }, 0);
  const saved = changeTown(town, { type: 'roads', roads: [{ x: 780, y: 480 }] }, 1);
  expect(saved.sites[0]).toMatchObject(old);
  expect(decorSnap(old, 'lake')).toEqual(old);
});
