import { expect, it } from 'vitest';
import { changeTown, startTown } from './town';
import { simulate, validSimulation, shiftMs, production, workPlan } from './simulation';
import { development } from './development';
import { capacity } from './economy';
import { roadError } from './roads';

const start = () => changeTown(startTown(0), { type: 'policy', policy: 'grow' }, 30000);
it('旧策略先结算，暂停不追补，零散时间跨操作保留', () => {
  const initial = start();
  expect(initial.simulation.shift).toBe(0);
  const partial = changeTown(initial, { type: 'rename', name: '小岛' }, 49999);
  expect(partial.simulation.carry).toBe(19999);
  const paused = changeTown(partial, { type: 'policy', policy: 'off' }, 50000);
  expect(paused.simulation).toMatchObject({
    food: 8,
    wood: 9,
    fund: 8,
    shift: 1,
    goods: 0,
    carry: 0,
  });
  expect(simulate(paused, 999999)).toEqual(paused.simulation);
  const paid = changeTown(paused, { type: 'dividend' }, 60000);
  expect(paid.coins).toBe(328);
  expect(paid.ledger[0]).toMatchObject({ label: '贸易分红', amount: 8 });
  expect(() => changeTown(paid, { type: 'dividend' }, 80000)).toThrow();
  expect(initial.simulation.fund).toBe(0);
});
it('离线封顶，分段模拟结果一致，天气和夜间休息影响分工', () => {
  const town = start();
  const half = changeTown(town, { type: 'rename', name: '海风' }, 1234567);
  const later = simulate(town, 1e10);
  expect(later).toEqual(simulate(half, 1e10));
  expect(later.shift).toBe(Math.floor((capacity(town) - town.elapsed) / shiftMs));
  expect(later.residents).toBe(4);
  const w = production(town);
  const night = workPlan({ ...later, shift: 6 }, w);
  expect(night.rest).toBe(1);
  expect(workPlan({ ...later, shift: 3 }, w).harvest).toBe(workPlan(later, w).harvest + 2);
  expect(validSimulation(later)).toBe(true);
  expect(validSimulation({ ...later, carry: shiftMs })).toBe(false);
});
it('建设只用公款与木材，遵守许可并保留手绘道路及景观', () => {
  let town = start();
  const road = { x: 300, y: 504 };
  town = changeTown(town, { type: 'roads', roads: [road] }, 30000);
  town = changeTown(
    town,
    { type: 'landscape', index: null, item: { x: 780, y: 456, kind: 'pine' } },
    30000,
  );
  const first = development(town)!.command!;
  expect(() => changeTown(town, first, 30000)).toThrow();
  const now = town.updated + capacity(town);
  for (let i = 0; i < 4; i++) {
    const plan = development(town)!;
    expect(plan.command?.type).toBe(i === 2 ? 'modernize' : 'settle');
    const before = simulate(town, now);
    town = changeTown(town, plan.command!, now);
    expect(town.simulation.fund).toBe(before.fund - plan.cost);
    expect(town.simulation.wood).toBe(before.wood - 8);
    expect(town.coins).toBe(320);
    expect(town.roads[0]).toEqual(road);
    expect(roadError(town, town.roads)).toBeNull();
    expect(town.scenery).toHaveLength(1);
  }
  expect(town.sites).toHaveLength(3);
  expect(town.sites[0]).not.toMatchObject({ x: 780, y: 456 });
  const trading = changeTown(town, { type: 'policy', policy: 'trade' }, now);
  expect(() => changeTown(trading, development(trading)!.command!, now)).toThrow();
});
it('高价策略囤货到达报价后再出货，策略变化不回算', () => {
  const town = changeTown(start(), { type: 'pricing', hold: true }, 30000);
  const waiting = simulate(town, 70000);
  expect(waiting).toMatchObject({ goods: 2, sold: 0, fund: 0 });
  const sold = simulate(town, 90000);
  expect(sold).toMatchObject({ sold: 2, fund: 20 });
  const changed = changeTown(town, { type: 'pricing', hold: false }, 70000);
  expect(changed.simulation.fund).toBe(0);
});
it('开拓、风暴、增援、护航和三岛联运按旧状态逐班结算', () => {
  let town = start();
  const first = { type: 'voyage', action: 'farm', island: 0 } as const;
  expect(() => changeTown(startTown(0), first, 0)).toThrow();
  const next = changeTown(town, first, town.updated);
  expect(town.simulation.islands.ports[0]).toBeNull();
  expect(next.simulation.islands.tide).toBe(0);
  expect(() => changeTown(next, { ...first, island: 2 }, next.updated)).toThrow();
  town = changeTown(next, { type: 'rename', name: '风雨港' }, 150000);
  expect(workPlan(town.simulation, production(town)).network.routes[0]?.closed).toBe(true);
  const guarded = changeTown(town, { ...first, action: 'escort' }, 150000);
  expect(workPlan(guarded.simulation, production(guarded)).network.food).toBe(4);
  expect(() => changeTown(guarded, { ...first, action: 'escort' }, 150000)).toThrow();
  town = changeTown(guarded, { ...first, action: 'supply' }, 150000);
  expect(town.simulation.islands.ports[0]?.people).toBe(4);
  town = changeTown(town, { ...first, action: 'log', island: 1 }, 400000);
  town = changeTown(town, { ...first, action: 'ship', island: 2 }, 400000);
  const mature = simulate(town, 2000000);
  expect(mature.islands.ports.map((p) => p?.people)).toEqual([10, 10, 10]);
  expect(workPlan(mature, production(town)).network.league).toBe(true);
  const changed = changeTown(town, { ...first, action: 'ship' }, 2000000);
  expect(workPlan(changed.simulation, production(town)).network.league).toBe(false);
  expect(changed.simulation.wood).toBe(mature.wood - 8);
  expect(() => changeTown(changed, { ...first, action: 'supply' }, 2000000)).toThrow();
});
it('多轮发展可建齐产业，经营库存有上限，已建产业能提升产能', () => {
  let town = start();
  const base = production(town);
  for (let step = 0; step < 80; step++) {
    const plan = development(town);
    if (!plan) break;
    const at = town.updated + capacity(town);
    town = changeTown(town, { type: 'collect' }, at);
    expect(validSimulation(town.simulation)).toBe(true);
    if (town.simulation.fund >= plan.cost && town.simulation.wood >= 8)
      town = changeTown(town, plan.command!, at);
  }
  expect(town.sites).toHaveLength(8);
  expect(production(town).markets).toBeGreaterThan(base.markets);
  expect(town.simulation.residents).toBeGreaterThanOrEqual(15);
});
