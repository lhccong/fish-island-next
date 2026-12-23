import { it, expect } from 'vitest';
import { originalTown as startTown, changeTown, distance } from '@/domain/town';
import { streets } from './paths';
import { streetLife } from './walks';
import { roofReports } from './earnings';
it('两名员工沿街相遇，轮流应答，停步后继续走', () => {
  const step = streetLife(streets(startTown(0).sites));
  let state = step(0);
  for (let i = 0; i < 100 && !state[0]?.text; i++) state = step(0.05);
  expect(state[0]?.text).toBeTruthy();
  expect(state.every((w) => w.paused)).toBe(true);
  expect(distance(state[0]!, state[1]!)).toBeLessThan(30);
  const reply = step(2.3);
  expect(reply[1]?.text).toBeTruthy();
  expect(reply[0]?.text).toBeUndefined();
  expect(distance(state[0]!, reply[0]!)).toBe(0);
  const after = step(2.2);
  expect(after.every((w) => !w.paused && !w.text)).toBe(true);
  expect(distance(state[0]!, after[0]!)).toBeGreaterThan(0);
});
it('一人也能停步自言自语，减少动态效果时原地休息，空镇无员工', () => {
  const town = changeTown(startTown(0), { type: 'assign', worker: 1, plot: null }, 0);
  const step = streetLife(streets(town.sites));
  const first = step(0, true);
  expect(step(5, true)[0]?.text).toBeTruthy();
  expect(step(1, true)[0]).toMatchObject({ x: first[0]!.x, y: first[0]!.y, paused: true });
  expect(step(2, true)[0]?.paused).toBe(false);
  expect(streetLife(streets([]))(10)).toEqual([]);
});
it('屋顶跨培养、收取按不同产速分段，不多记金币，保留余数', () => {
  const town = startTown(0);
  const report = roofReports();
  const farm = (data: typeof town, at: number) =>
    report(data, at).find((p) => p.plot === 0)?.amount;
  expect(farm(town, 0)).toBeUndefined();
  expect(farm(town, 3200)).toBe(1);
  const trained = changeTown(town, { type: 'train', worker: 0 }, 6000);
  expect(farm(trained, 6100)).toBeUndefined();
  const paid = changeTown(trained, { type: 'collect' }, 8000);
  const saved = structuredClone(paid);
  farm(paid, 8000);
  expect(farm(paid, 13200)).toBe(4);
  expect(farm(paid, 23200)).toBe(5);
  expect(paid).toEqual(saved);
  const gone = changeTown(paid, { type: 'remove', plot: 0 }, 25000);
  expect(farm(gone, 33200)).toBeUndefined();
});
it('离线达到上限不再弹出，恢复显示时不补播', () => {
  const town = startTown(0);
  const report = roofReports();
  const day = 86400000;
  expect(report(town, day)).toEqual([]);
  expect(report(town, day + 11000)).toEqual([]);
  expect(roofReports()(town, 700000)).toEqual([]);
});
