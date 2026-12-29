import { expect, it } from 'vitest';
import {
  buildingSnap,
  changeTown,
  originalTown,
  planArrangement,
  planRoads,
  rate,
  roadLine,
  startTown,
  type Town,
} from './index';

it('旧铺位按行列对齐，保留空位、员工和朝向，按旧布局结算一次', () => {
  const town = originalTown(0);
  Object.assign(town.sites[0]!, { facing: 3, level: 2, branch: 'cluster' });
  const before = structuredClone(town);
  const plan = planArrangement(town)!;
  expect(plan.moved).toBeGreaterThan(0);
  expect(plan.command.added).toEqual([]);
  const points = plan.command.positions;
  expect(points.map(buildingSnap)).toEqual(points);
  const lines = (key: 'x' | 'y') => [...new Set(points.map((p) => p[key]))].sort((a, b) => a - b);
  for (const line of [lines('x'), lines('y')]) {
    expect(line).toHaveLength(3);
    expect(line.map((x) => x - line[0]!)).toEqual([0, 72, 144]);
  }
  const saved = changeTown(town, plan.command, 60000);
  expect(saved.sites).toEqual(plan.sites);
  expect(saved.pending).toBe(rate(town));
  expect(saved.coins).toBe(town.coins);
  expect(saved.ledger).toEqual(town.ledger);
  expect(saved.version).toBe(1);
  expect(town).toEqual(before);
  for (const [i, site] of town.sites.entries()) {
    const actual = saved.sites[i];
    expect(actual && { ...actual, x: site?.x, y: site?.y }).toEqual(site);
  }
  expect(planArrangement(saved)?.moved).toBe(0);
});

it('保留原路和障碍，补路接到码头，二次整理无需再次提交', () => {
  const town: Town = {
    ...originalTown(0),
    roads: roadLine({ x: 540, y: 528 }, { x: 1068, y: 528 }),
    scenery: [{ x: 780, y: 408, kind: 'oak' }],
    fences: [{ x: 768, y: 456, axis: 'x', style: 'wood' }],
  };
  const plan = planArrangement(town)!;
  expect(plan.command.added.length).toBeGreaterThan(0);
  const saved = changeTown(town, plan.command, 0);
  expect(saved.roads).toEqual([...town.roads, ...plan.command.added]);
  expect(saved.scenery).toEqual(town.scenery);
  expect(saved.fences).toEqual(town.fences);
  expect(planRoads(saved, saved.roads)).toMatchObject({ added: [], unreachable: [] });
  expect(planArrangement(saved)?.moved).toBe(0);
});

it('空镇没有方案，单栋吸附网格，已吸附但错行的两栋仍能排齐', () => {
  expect(planArrangement(startTown(0))).toBeNull();
  const one = changeTown(startTown(0), { type: 'build', kind: 'farm', at: { x: 680, y: 480 } }, 0);
  const aligned = changeTown(one, planArrangement(one)!.command, 0);
  expect(planArrangement(aligned)?.moved).toBe(0);
  const two = changeTown(aligned, { type: 'build', kind: 'bakery', at: { x: 840, y: 468 } }, 0);
  const [left, right] = planArrangement(two)!.command.positions;
  expect(right).toEqual({ x: left!.x + 72, y: left!.y });
});

it('拒绝缺失、错格、重叠和压路的整批位置，不破坏原档', () => {
  const town = originalTown(0);
  const initial = structuredClone(town);
  const { command } = planArrangement(town)!;
  const rest = command.positions.slice(1);
  for (const positions of [
    rest,
    [rest[0]!, ...rest],
    [{ x: 769, y: 468 }, ...rest],
    [{ x: 0, y: 12 }, ...rest],
  ])
    expect(() => changeTown(town, { ...command, positions }, 0)).toThrow();
  const first = command.positions[0]!;
  expect(() =>
    changeTown(town, { ...command, added: [{ x: first.x + 12, y: first.y - 12 }] }, 0),
  ).toThrow();
  expect(town).toEqual(initial);
});
