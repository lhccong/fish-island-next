import type { Simulation } from './simulation';
import { civilization } from './civilizations';

export const trades = ['粮农', '林匠', '海商'] as const;
export type Colony = { trade: number; people: number; guard: number; age: number };
export type Islands = { tide: number; ports: (Colony | null)[] };
export type Voyage = {
  type: 'voyage';
  island: number;
  action: 'farm' | 'log' | 'ship' | 'escort' | 'supply';
};
export const newIslands = (): Islands => ({ tide: 2, ports: [null, null, null] });
const within = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max;
export function validIslands(a: Islands) {
  return (
    !!a &&
    within(a.tide, 6) &&
    Array.isArray(a.ports) &&
    a.ports.length === 3 &&
    a.ports.every(
      (p) =>
        p === null ||
        (!!p &&
          within(p.trade, 2) &&
          within(p.people, 10) &&
          p.people >= 2 &&
          within(p.guard, 4) &&
          within(p.age, 3)),
    )
  );
}
export function copyIslands(a: Islands): Islands {
  return { tide: a.tide, ports: a.ports.map((p) => p && { ...p }) };
}
export function fleet(s: Simulation) {
  const { ports } = s.islands;
  const profile = civilization(s.map);
  const storm = Math.floor(s.shift / 8) % 3;
  const turns = 6 - (s.shift % 8);
  const yields = [0, 0, 0];
  const routes = ports.map((p, i) => {
    const closed = !!p && storm === i && turns <= 0 && !p.guard;
    const count =
      p && !closed
        ? (1 + Math.floor(p.people / 4) + Number(p.trade === profile.islands[i]!.best)) *
          (p.guard ? 2 : 1)
        : 0;
    if (p) yields[p.trade] = yields[p.trade]! + count;
    return { closed, count };
  });
  const league =
    ports.every((p) => p && p.people >= 6) && new Set(ports.map((p) => p?.trade)).size === 3;
  return { routes, storm, turns, league, food: yields[0]!, wood: yields[1]!, goods: yields[2]! };
}
export function sail(s: Simulation, network: ReturnType<typeof fleet>) {
  const a = s.islands;
  if ((s.shift + 1) % 2 === 0) a.tide = Math.min(6, a.tide + 1);
  a.ports.forEach((p, i) => {
    if (!p) return;
    if (!network.routes[i]!.closed && p.people < 10) {
      p.age++;
      if (p.age === 4) {
        p.age = 0;
        p.people++;
      }
    }
    if (p.guard) p.guard--;
  });
}
export function voyage(s: Simulation, cmd: Voyage) {
  const { island: i, action } = cmd;
  const a = s.islands;
  const p = a.ports[i];
  if (s.policy === 'off' || !within(i, 2)) throw new Error('请先开始经营');
  if (action === 'supply') {
    if (!p || p.people >= 10 || s.food < 6 || s.wood < 4) throw new Error('无法增援');
    s.food -= 6;
    s.wood -= 4;
    p.people++;
  } else if (action === 'escort') {
    if (!p || p.guard || a.tide < 2) throw new Error('无法护航');
    a.tide -= 2;
    p.guard = 4;
  } else {
    const trade = ['farm', 'log', 'ship'].indexOf(action);
    if (trade < 0 || p?.trade === trade) throw new Error('无效产业');
    if (!p) {
      if (a.tide < 2) throw new Error('潮能不足');
      a.tide -= 2;
      a.ports[i] = { trade, people: 2, guard: 0, age: 0 };
    } else {
      if (s.wood < 8) throw new Error('木材不足');
      s.wood -= 8;
      p.trade = trade;
    }
  }
}
