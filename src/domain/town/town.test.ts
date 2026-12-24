import { expect, it } from 'vitest';
import { changeTown, buildingGain, specialty } from './town';
import { revenue, rate, petBonus, accrued } from './economy';
import { originalTown as startTown } from './example';
import { kinds, plans } from './catalog';

it('四种产业都能双向联动，预览与实际一致，按实际距离判断', () => {
  const initial = startTown(0);
  for (const kind of kinds) {
    const town = { ...initial, sites: initial.sites.map(() => null), levels: [0, 0, 0, 0] };
    const first = changeTown(town, { type: 'build', at: { x: 725, y: 375 }, kind }, 0);
    const partner = plans[kind].partner;
    expect(buildingGain(first, { x: 515, y: 550 }, partner)).toBe(plans[partner].rate / 2);
    expect(buildingGain(first, { x: 832, y: 430 }, partner)).toBe(plans[partner].rate / 2 + 4);
    const next = changeTown(first, { type: 'build', kind: partner, at: { x: 832, y: 430 } }, 0);
    expect(rate(next) - rate(first)).toBe(buildingGain(first, { x: 832, y: 430 }, partner));
    expect(specialty(next)).toBe(plans[kind].sector + '小镇');
  }
});
it('改建、互换与拆除保留岗位规则并按原产速结算', () => {
  const start = { ...startTown(100), coins: 1500 };
  const built = changeTown(start, { type: 'build', at: { x: 708, y: 395 }, kind: 'bakery' }, 60100);
  expect(built.pending).toBe(rate(start));
  const solo = changeTown(built, { type: 'upgrade', plot: 0, branch: 'solo' }, 60100);
  const linked = changeTown(built, { type: 'upgrade', plot: 0, branch: 'cluster' }, 60100);
  expect(rate(linked) - rate(solo)).toBe(-1);
  expect(() => changeTown(linked, { type: 'upgrade', plot: 0, branch: 'solo' }, 60100)).toThrow();
  const moved = changeTown(linked, { type: 'move', plot: 0, to: 7 }, 60100);
  expect(moved.sites[0]).toMatchObject({ kind: 'farm', worker: 0, x: linked.sites[7]!.x });
  expect(moved.sites[7]).toMatchObject({ kind: 'mill', x: linked.sites[0]!.x });
  expect(revenue(moved, 0)).toBeLessThan(revenue(solo, 0));
  const gone = changeTown(moved, { type: 'remove', plot: 0 }, 60100);
  expect(gone.sites[0]).toBeNull();
  expect(gone.coins).toBe(moved.coins + 50);
  expect(gone.levels[0]).toBe(1);
  expect(start.sites[0]?.branch).toBeNull();
});
it('员工招募、训练与专长影响产速，员工与宠物各有分工', () => {
  const start = startTown(0);
  expect(() => changeTown(start, { type: 'assign', worker: 2, plot: 2 }, 0)).toThrow();
  const hired = changeTown(start, { type: 'hire', worker: 2 }, 0);
  const trained = changeTown(hired, { type: 'train', worker: 2 }, 0);
  const assigned = changeTown(trained, { type: 'assign', worker: 2, plot: 2 }, 0);
  expect(revenue(assigned, 2) - revenue(start, 2)).toBe(4);
  expect(() => changeTown(assigned, { type: 'assign', worker: 2, plot: 0 }, 0)).toThrow();
  const moved = changeTown(assigned, { type: 'assign', worker: 2, plot: 7 }, 0);
  expect(moved.sites[2]?.worker).toBeNull();
  expect(revenue(moved, 7) - revenue(start, 7)).toBe(2);
  expect(petBonus(changeTown(moved, { type: 'pet', job: 'help' }, 0))).toBe(2);
  expect(petBonus(changeTown(moved, { type: 'pet', job: 'greet' }, 0))).toBe(5);
});
it('初始金库至多 6 小时，降产不丢旧收益，重复领取无效', () => {
  const town = startTown(500);
  expect(accrued(town, 0)).toBe(0);
  const cap = rate(town) * 360;
  const gone = changeTown(town, { type: 'remove', plot: 0 }, 2e8);
  expect(accrued(gone, 2e8)).toBe(cap);
  const paid = changeTown(gone, { type: 'collect' }, 2e8);
  expect(paid.coins).toBe(cap + gone.coins);
  expect(() => changeTown(paid, { type: 'collect' }, 2e8)).toThrow();
});
it('拒绝无效命令', () => {
  const town = startTown(0);
  expect(() =>
    changeTown(town, { type: 'build', kind: 'bakery', at: { x: 623, y: 388 } }, 0),
  ).toThrow();
  expect(() => changeTown(town, { type: 'move', plot: 0, to: 12 }, 0)).toThrow();
  expect(() => changeTown({ ...town, coins: 0 }, { type: 'train', worker: 0 }, 0)).toThrow();
  expect(() => changeTown(town, { type: 'rename', name: '  ' }, 0)).toThrow();
  expect(() => changeTown(town, { type: 'hire', worker: 0 }, 0)).toThrow();
});

it('支持任意陆地坐标和超过十二栋的聚落，拒绝界外与重叠', () => {
  let town: ReturnType<typeof startTown> = {
    ...startTown(0),
    coins: 300000,
    slots: 14,
    permits: { ...startTown(0).permits, garden: 6 },
  };
  for (const at of [
    { x: 10, y: 456 },
    { x: 520, y: 942 },
    { x: 719, y: 480 },
    { x: 620.1, y: 500 },
  ]) {
    expect(() => changeTown(town, { type: 'build', kind: 'garden', at }, 0)).toThrow();
  }
  for (const at of [
    { x: 708, y: 399 },
    { x: 600, y: 517 },
    { x: 731, y: 609 },
    { x: 456, y: 586 },
    { x: 550, y: 648 },
  ]) {
    town = changeTown(town, { type: 'build', kind: 'garden', at }, 0);
  }
  expect(town.sites.filter(Boolean)).toHaveLength(14);
  const moved = changeTown(town, { type: 'move', plot: 0, to: { x: 794, y: 318 } }, 0);
  expect(moved.sites[0]).toMatchObject({ x: 794, y: 318, worker: 0 });
  expect(() => changeTown(moved, { type: 'move', plot: 0, to: { x: 795, y: 470 } }, 0)).toThrow();
});
