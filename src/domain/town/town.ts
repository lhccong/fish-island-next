import {
  plans,
  people,
  petJobs,
  trainingCost,
  recruitCost,
  upgradeCost,
  maxLevel,
  type Town,
  type Site,
  type Command,
  type Kind,
} from './catalog';
import { distance, linkDistance, freeIndex, type Point } from './land';

import { fenceError, obstruction, decorError } from './fences';
export function startTown(now: number): Town {
  return {
    name: '海风小镇',
    coins: 600,
    pending: 0,
    updated: now,
    version: 0,
    fences: [],
    sites: [],
    scenery: [],
    levels: [1, 1, 0, 0],
    pet: 'roam',
  };
}
export const siteName = (site: Site) => plans[site.kind][site.branch ?? 'name'];
export function revenue(town: Town, plot: number) {
  const site = town.sites[plot];
  if (!site) return 0;
  const plan = plans[site.kind];
  const links = town.sites.filter(
    (other) => other?.kind === plan.partner && distance(other, site) <= linkDistance,
  ).length;
  const employee = site.worker;
  const labor =
    employee === null
      ? 0
      : town.levels[employee]! * (people[employee]!.sector === plan.sector ? 8 : 4);
  return (
    plan.rate +
    labor +
    (site.branch === 'solo' ? 16 : 0) +
    links * (site.branch === 'cluster' ? 30 : 10)
  );
}
export function petBonus(town: Town) {
  if (town.pet === 'roam') return 8;
  if (town.pet === 'help')
    return town.sites.reduce(
      (sum, s) => sum + (s?.worker != null ? town.levels[s.worker]! * 4 : 0),
      0,
    );
  return town.sites.filter((s) => s && ['度假', '商业'].includes(plans[s.kind].sector)).length * 3;
}
export const rate = (town: Town) =>
  town.sites.reduce((sum, site, i) => sum + (site ? revenue(town, i) : 0), petBonus(town));
function available(town: Town, kind: Kind) {
  const free = people
    .map((_, i) => i)
    .filter((i) => town.levels[i] && !town.sites.some((s) => s?.worker === i));
  return free.find((i) => people[i]!.sector === plans[kind].sector) ?? free[0] ?? null;
}
export function buildingGain(town: Town, at: Point, kind: Kind) {
  const sites = town.sites.slice();
  sites[freeIndex(sites)] = { x: at.x, y: at.y, kind, branch: null, worker: available(town, kind) };
  return rate({ ...town, sites }) - rate(town);
}
export const earningTime = (town: Town, now: number) =>
  Math.min(86400000, Math.max(0, now - town.updated));
export const accrued = (town: Town, now: number) =>
  town.pending + rate(town) * (earningTime(town, now) / 60000);
export function specialty(town: Town) {
  const totals = new Map<string, number>();
  for (const site of town.sites) {
    if (!site) continue;
    const sector = plans[site.kind].sector;
    totals.set(sector, (totals.get(sector) ?? 0) + (site.branch ? 2 : 1));
  }
  const [a, b] = [...totals].sort((x, y) => y[1] - x[1]);
  return a && a[1] !== b?.[1] ? a[0] + '小镇' : '自由小镇';
}
export function validName(name: string) {
  return name.trim().length > 0 && name.length <= 10 && !/[\u2028\u2029\r\n]/.test(name);
}
function ensure(ok: unknown): asserts ok {
  if (!ok) throw new Error('操作无效，请检查地块、员工和余额。');
}
export function changeTown(current: Town, cmd: Command, now: number): Town {
  const town: Town = {
    ...current,
    version: current.version + 1,
    updated: Math.max(current.updated, now),
    pending: accrued(current, now),
    sites: current.sites.map((s) => s && { ...s }),
    levels: [...current.levels],
  };
  const charge = (cost: number) => {
    ensure(town.coins >= cost);
    town.coins -= cost;
  };
  if ('plot' in cmd && cmd.plot !== null)
    ensure(Number.isInteger(cmd.plot) && town.sites[cmd.plot]);
  if ('worker' in cmd) ensure(Number.isInteger(cmd.worker) && people[cmd.worker]);
  switch (cmd.type) {
    case 'landscape': {
      const { index, item } = cmd;
      ensure(index === null || (Number.isInteger(index) && town.scenery[index]));
      const scenery = town.scenery.slice();
      if (item) {
        ensure(!decorError(town, item, index ?? -1));
        scenery[index ?? scenery.length] = { x: item.x, y: item.y, kind: item.kind };
      } else {
        ensure(index !== null);
        scenery.splice(index, 1);
      }
      town.scenery = scenery;
      break;
    }
    case 'fences':
      ensure(!fenceError(town.sites, cmd.fences, town.scenery));
      town.fences = cmd.fences.map(({ x, y, axis, style }) => ({ x, y, axis, style }));
      break;
    case 'rename':
      ensure(validName(cmd.name));
      town.name = cmd.name.trim();
      break;
    case 'collect': {
      const amount = Math.floor(town.pending);
      ensure(amount > 0);
      town.pending -= amount;
      town.coins += amount;
      break;
    }
    case 'pet':
      ensure(Object.hasOwn(petJobs, cmd.job));
      town.pet = cmd.job;
      break;
    case 'build':
      ensure(
        Object.hasOwn(plans, cmd.kind) &&
          !obstruction(town.sites, cmd.at, -1, town.fences, town.scenery),
      );
      charge(plans[cmd.kind].cost);
      town.sites[freeIndex(town.sites)] = {
        x: cmd.at.x,
        y: cmd.at.y,
        kind: cmd.kind,
        worker: available(town, cmd.kind),
        branch: null,
      };
      break;
    case 'move': {
      const site = town.sites[cmd.plot];
      ensure(site);
      if (typeof cmd.to === 'number') {
        const other = town.sites[cmd.to];
        ensure(Number.isInteger(cmd.to) && other && cmd.to !== cmd.plot);
        town.sites[cmd.to] = { ...other, x: site.x, y: site.y };
        town.sites[cmd.plot] = { ...site, x: other.x, y: other.y };
      } else {
        ensure(!obstruction(town.sites, cmd.to, cmd.plot, town.fences, town.scenery));
        site.x = cmd.to.x;
        site.y = cmd.to.y;
      }
      break;
    }
    case 'remove': {
      const site = town.sites[cmd.plot];
      ensure(site);
      town.coins += plans[site.kind].cost / 2;
      town.sites[cmd.plot] = null;
      break;
    }
    case 'upgrade': {
      const site = town.sites[cmd.plot];
      ensure(site && !site.branch && (cmd.branch === 'solo' || cmd.branch === 'cluster'));
      charge(upgradeCost);
      site.branch = cmd.branch;
      break;
    }
    case 'hire':
    case 'train': {
      const level = town.levels[cmd.worker]!;
      ensure(cmd.type === 'hire' ? level === 0 : level > 0 && level < maxLevel);
      charge(level ? trainingCost(level) : recruitCost);
      town.levels[cmd.worker] = level + 1;
      break;
    }
    case 'assign': {
      ensure(town.levels[cmd.worker]);
      for (const site of town.sites) if (site?.worker === cmd.worker) site.worker = null;
      if (cmd.plot !== null) {
        const site = town.sites[cmd.plot];
        ensure(site && site.worker === null);
        site.worker = cmd.worker;
      }
      break;
    }
    default:
      throw new Error('未知操作');
  }
  return town;
}
