import { expect, it } from 'vitest';
import {
  changeTown,
  extendFence,
  removeFence,
  fenceError,
  originalTown as startTown,
  type Fence,
} from './index';
const town = startTown(0);
const from = { x: 672, y: 312 },
  to = { x: 816, y: 312 };
const rail = extendFence([], from, to, 'wood');
it('吸附连续转角，逆向改材质不重复占用，单独拆段', () => {
  expect(rail.fences).toHaveLength(6);
  const corner = extendFence(rail.fences, rail.end, { x: 819, y: 430 }, 'hedge');
  expect(corner.end).toEqual({ x: 816, y: 432 });
  expect(corner.fences).toHaveLength(11);
  expect(fenceError(town.sites, corner.fences)).toBeNull();
  const stone = extendFence(corner.fences, to, from, 'stone');
  expect(stone.fences.filter((f) => f.style === 'stone')).toHaveLength(6);
  const cut = removeFence(stone.fences, { x: 685, y: 308 });
  expect(cut).toHaveLength(10);
  expect(removeFence(cut, { x: 150, y: 100 })).toEqual(cut);
  expect(rail.fences[0]?.style).toBe('wood');
});
it('空地可围栏，禁止无效坐标、重复、边界、建筑重叠及后续占用', () => {
  const saved = changeTown(town, { type: 'fences', fences: rail.fences }, 1);
  expect(town.fences).toEqual([]);
  expect(saved.coins).toBe(town.coins);
  const first = rail.fences[0]!;
  for (const bad of [
    [first, first],
    [{ ...first, x: 671 }],
    [{ ...first, x: 0, y: 456 }],
    [{ ...first, x: 720, y: 480 }],
    [{ ...first, style: 'bad' } as unknown as Fence],
  ]) {
    expect(() => changeTown(saved, { type: 'fences', fences: bad }, 2)).toThrow();
  }
  expect(() => changeTown(saved, { type: 'move', plot: 0, to }, 2)).toThrow();
  expect(() => changeTown(saved, { type: 'build', kind: 'bakery', at: to }, 2)).toThrow();
  const bare = changeTown(saved, { type: 'fences', fences: [] }, 2);
  expect(changeTown(bare, { type: 'build', kind: 'bakery', at: to }, 3).sites[1]).toMatchObject(to);
});
