import { expect, it } from 'vitest';
import {
  avoidRoad,
  planArrangement,
  changeTown,
  dock,
  planRoads,
  roadError,
  roadKey,
  roadLine,
  startTown,
} from './index';

const first = changeTown(startTown(0), { type: 'build', kind: 'farm', at: { x: 780, y: 464 } }, 0);
const second = changeTown(first, { type: 'build', kind: 'inn', at: { x: 876, y: 392 } }, 0);
const main = roadLine(dock, { x: 780, y: 504 });

it('旧版东西门向外接一格，避开旧占地且不穿过门前障碍', () => {
  for (const facing of [1, 3] as const) {
    const site = { ...first.sites[0]!, x: 768, y: 468, facing };
    const sign = facing === 1 ? -1 : 1;
    const town = { ...first, sites: [site] };
    const front = { x: site.x + sign * 36, y: 480 };
    const outer = { x: site.x + sign * 60, y: 480 };
    const avoid = avoidRoad(town.sites, town.scenery);
    const board = { ...town, avoidRoad: avoid };
    expect(planRoads(town, []).added).toContainEqual(front);
    const route = planRoads(board, []);
    expect(route.added).toContainEqual(outer);
    expect(route.added.some(avoid)).toBe(false);
    expect(planRoads(board, route.added).added).toEqual([]);
    const tree = { ...front, kind: 'oak' as const };
    expect(planRoads({ ...board, scenery: [tree] }, []).unreachable).toEqual([1]);
  }
});

it('密集建筑可一键重排并重新接通，保留景观围栏和空铺位，不会部分保存', () => {
  const town = {
    ...second,
    sites: [{ ...first.sites[0]!, x: 768, y: 468 }, null, { ...second.sites[1]!, x: 768, y: 516 }],
    scenery: [{ kind: 'oak' as const, x: 876, y: 504 }],
    fences: [{ x: 600, y: 456, axis: 'x' as const, style: 'wood' as const }],
    roads: [{ x: 420, y: 480 }],
  };
  const before = structuredClone(town);
  expect(planRoads(town, town.roads).unreachable).toEqual([1]);
  const plan = planArrangement(town, { replaceRoads: true })!;
  expect(plan.moved).toBeGreaterThan(0);
  expect(plan.command.replaceRoads).toBe(true);
  const saved = changeTown(town, plan.command, 1);
  expect(saved.sites[1]).toBeNull();
  expect(saved.scenery).toEqual(town.scenery);
  expect(saved.fences).toEqual(town.fences);
  expect(saved.roads).toEqual(plan.roads);
  expect(saved.roads).not.toContainEqual(town.roads[0]);
  expect(planRoads(saved, saved.roads)).toMatchObject({ added: [], unreachable: [] });
  expect(() => changeTown(town, { ...plan.command, added: [{ x: 876, y: 504 }] }, 1)).toThrow();
  expect(town).toEqual(before);
  expect(
    planArrangement({ ...town, scenery: [{ ...dock, kind: 'lake' }] }, { replaceRoads: true }),
  ).toBeNull();
});

it('空地不生成道路，也不为拆掉的铺位补路', () => {
  expect(planRoads(startTown(0), [])).toEqual({ added: [], unreachable: [], total: 0 });
  const gone = changeTown(first, { type: 'remove', plot: 0 }, 0);
  expect(planRoads(gone, main)).toEqual({ added: [], unreachable: [], total: 0 });
});
it('复用手绘的主干道，补齐断点并接到支路，重复采用不增铺', () => {
  const existing = main.filter((p) => p.x !== 996);
  const plan = planRoads(second, existing);
  expect(plan.total).toBe(2);
  expect(plan.unreachable).toEqual([]);
  expect(plan.added).toHaveLength(4);
  expect(plan.added).toContainEqual({ x: 996, y: 504 });
  expect(plan.added).toContainEqual({ x: 876, y: 432 });
  expect(existing).toHaveLength(main.length - 1);
  expect(second.roads).toEqual([]);
  const roads = [...existing, ...plan.added];
  const saved = changeTown(second, { type: 'roads', roads }, 1);
  expect(saved.roads).toEqual(roads);
  expect(saved.coins).toBe(second.coins);
  expect(planRoads(saved, roads).added).toEqual([]);
});
it('绕开沿途湖泊、建筑与海岸，路线合法且与存档顺序无关', () => {
  const town = changeTown(
    second,
    { type: 'landscape', index: null, item: { x: 936, y: 520, kind: 'lake' } },
    0,
  );
  const plan = planRoads(town, []);
  expect(plan.unreachable).toEqual([]);
  expect(roadError(town, plan.added)).toBeNull();
  expect(plan.added).toContainEqual(dock);
  expect(plan.added).toContainEqual({ x: 780, y: 504 });
  expect(plan.added).toContainEqual({ x: 876, y: 432 });
  expect(new Set(plan.added.map(roadKey)).size).toBe(plan.added.length);
  expect(planRoads({ ...town, sites: town.sites.slice().reverse() }, [])).toEqual(plan);
});
it('门前被树挡住时保留编号，其他店仍可接入', () => {
  const town = changeTown(
    second,
    { type: 'landscape', index: null, item: { x: 780, y: 525, kind: 'oak' } },
    0,
  );
  const plan = planRoads(town, []);
  expect(plan.unreachable).toEqual([1]);
  expect(plan.added).toContainEqual({ x: 876, y: 432 });
  expect(roadError(town, plan.added)).toBeNull();
  expect(planRoads({ ...town, sites: [town.sites[0]!] }, []).added).toEqual([]);
});
it('已有斜路直通码头时保持原样', () => {
  const path = roadLine(dock, { x: 996, y: 432 });
  const town = changeTown(
    startTown(0),
    { type: 'build', kind: 'market', at: { x: 996, y: 396 } },
    0,
  );
  expect(planRoads(town, path).added).toEqual([]);
});

it('转向不改变道路和账目，搬迁与互换保留各自朝向', () => {
  const built = changeTown(
    first,
    { type: 'build', kind: 'inn', at: { x: 876, y: 392 }, facing: 3 },
    0,
  );
  const town = changeTown(built, { type: 'roads', roads: main }, 0);
  let next = town;
  for (const facing of [1, 2, 3, 0]) {
    next = changeTown(next, { type: 'rotate', plot: 0 }, 0);
    expect(next.sites[0]).toEqual({ ...town.sites[0], facing });
    expect(next.roads).toEqual(main);
    expect(next.coins).toBe(town.coins);
    expect(next.ledger).toEqual(town.ledger);
  }
  const swapped = changeTown(town, { type: 'move', plot: 0, to: 1, facing: 2 }, 0);
  expect(swapped.sites[1]).toMatchObject({ kind: 'inn', facing: 3, x: 780, y: 464 });
  const moved = changeTown(swapped, { type: 'move', plot: 0, to: { x: 625, y: 368 } }, 0);
  expect(moved.sites[0]).toMatchObject({ kind: 'farm', facing: 2, x: 625, y: 368 });
  expect(() => changeTown(town, { type: 'rotate', plot: 2 }, 0)).toThrow();
  expect(() => changeTown(town, { type: 'move', plot: 0, to: 1, facing: 4 as 0 }, 0)).toThrow();
  expect(() =>
    changeTown(first, { type: 'build', at: { x: 876, y: 392 }, kind: 'inn', facing: -1 as 0 }, 0),
  ).toThrow();
});
