import { expect, it } from 'vitest';
import { changeTown, startTown, buildingGain, rate, dock, validScenery, type Decor } from './index';

it('空草地允许在旧湖与山上建造，首批员工按专长就位，固定海岸与码头保留', () => {
  const empty = startTown(0);
  expect(empty).toMatchObject({ sites: [], scenery: [], fences: [] });
  for (const p of [dock, { x: 1310, y: 456 }]) {
    expect(() => changeTown(empty, { type: 'build', kind: 'farm', at: p }, 0)).toThrow();
    expect(() =>
      changeTown(empty, { type: 'landscape', item: { ...p, kind: 'oak' }, index: null }, 0),
    ).toThrow();
  }
  const at = { x: 310, y: 456 };
  const cafe = changeTown(empty, { type: 'build', kind: 'cafe', at }, 10);
  expect(rate(cafe) - rate(empty)).toBe(buildingGain(empty, at, 'cafe'));
  expect(cafe.sites[0]?.worker).toBe(1);
  const farm = changeTown(cafe, { type: 'build', kind: 'farm', at: { x: 468, y: 307 } }, 20);
  expect(farm.sites[1]?.worker).toBe(0);
});
it('湖、麦田和山与树可以分别移动、移除，不能和围栏、建筑或景观冲突', () => {
  const lake: Decor = { kind: 'lake', x: 750, y: 480 };
  const town = changeTown(startTown(0), { type: 'landscape', index: null, item: lake }, 1);
  const at = { x: 750, y: 480 };
  expect(() => changeTown(town, { type: 'build', at, kind: 'cafe' }, 2)).toThrow();
  expect(() =>
    changeTown(town, { type: 'fences', fences: [{ x: 744, y: 480, axis: 'x', style: 'wood' }] }, 2),
  ).toThrow();
  for (const kind of ['peak', 'wheat', 'pine', 'oak', 'maple'] as const) {
    expect(() =>
      changeTown(town, { type: 'landscape', index: null, item: { ...at, kind } }, 2),
    ).toThrow();
    const moved = changeTown(town, { type: 'landscape', index: 0, item: { ...lake, x: 490 } }, 2);
    const pair = changeTown(moved, { type: 'landscape', index: null, item: { ...at, kind } }, 3);
    expect(validScenery(pair)).toBe(true);
    expect(changeTown(pair, { type: 'landscape', index: 0, item: null }, 4).scenery).toEqual([
      { ...at, kind },
    ]);
  }
  expect(town.scenery).toEqual([lake]);
});
