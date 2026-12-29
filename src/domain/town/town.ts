import { voyage } from './archipelago';
import { applyArrangement } from './arrangement';
import { newSimulation, simulate, policies, residentsAfterBuilding } from './simulation';
import { invest } from './development';
import { validFacing, turn } from './facing';
import {
  plans,
  people,
  petJobs,
  trainingCost,
  recruitCost,
  upgradeCost,
  maxLevel,
  maxBuildingLevel,
  maxVault,
  ledgerLimit,
  type Town,
  type Site,
  type Command,
  type Kind,
} from './catalog';
import { decide, newChronicle } from './events';
import { emptyFishing, fishCommand } from './fishing';
import { canBuild, unlocked } from './permits';
import { freeIndex, type Point } from './land';

import {
  rate,
  accrued,
  earningTime,
  buildCost,
  improveCost,
  petCost,
  harborCost,
  vaultCost,
  refund,
} from './economy';
import { roadError } from './roads';
import { fenceError, obstruction, decorError } from './fences';
export function startTown(now: number): Town {
  return {
    simulation: newSimulation(),
    name: '海风小镇',
    story: newChronicle(),
    fishing: emptyFishing(),
    coins: 320,
    slots: 2,
    permits: {},
    petLevel: 1,
    vault: 0,
    harbor: 0,
    elapsed: 0,
    ledger: [],
    pending: 0,
    updated: now,
    version: 0,
    roads: [],
    fences: [],
    sites: [],
    scenery: [],
    levels: [1, 1, 0, 0],
    pet: 'roam',
  };
}
export const siteName = (site: Site) => plans[site.kind][site.branch ?? 'name'];
function available(town: Town, kind: Kind) {
  const free = people.flatMap((_, i) =>
    town.levels[i] && !town.sites.some((s) => s?.worker === i) ? [i] : [],
  );
  return free.find((i) => people[i]!.sector === plans[kind].sector) ?? free[0] ?? null;
}
function newSite(town: Town, at: Point, kind: Kind): Site {
  return {
    x: at.x,
    y: at.y,
    kind,
    level: 1,
    branch: null,
    worker: available(town, kind),
  };
}
export function buildingGain(town: Town, at: Point, kind: Kind) {
  const sites = town.sites.slice();
  sites[freeIndex(sites)] = newSite(town, at, kind);
  return rate({ ...town, sites }) - rate(town);
}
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
export function changeTown(current: Town, cmd: Command, now: number, random = Math.random): Town {
  const town: Town = {
    ...current,
    simulation: simulate(current, now),
    version: current.version + 1,
    updated: Math.max(current.updated, now),
    pending: accrued(current, now),
    elapsed: current.elapsed + earningTime(current, now),
    sites: current.sites.map((s) => s && { ...s }),
    levels: [...current.levels],
  };
  const post = (amount: number, label: string) => {
    const balance = town.coins + amount;
    ensure(Number.isSafeInteger(balance) && balance >= 0);
    town.coins = balance;
    town.ledger = [{ at: town.updated, amount, label }, ...town.ledger].slice(0, ledgerLimit);
  };
  if ('plot' in cmd && cmd.plot !== null)
    ensure(Number.isInteger(cmd.plot) && town.sites[cmd.plot]);
  if ('worker' in cmd) ensure(Number.isInteger(cmd.worker) && people[cmd.worker]);
  switch (cmd.type) {
    case 'voyage':
      voyage(town.simulation, cmd);
      break;
    case 'policy':
      ensure(Object.hasOwn(policies, cmd.policy));
      town.simulation.policy = cmd.policy;
      break;
    case 'pricing':
      ensure(typeof cmd.hold === 'boolean');
      town.simulation.hold = cmd.hold;
      break;
    case 'dividend':
      ensure(town.simulation.fund > 0);
      post(town.simulation.fund, '贸易分红');
      town.simulation.fund = 0;
      break;
    case 'cast':
    case 'reel':
    case 'sellFish':
      town.fishing = fishCommand(town.fishing, cmd, town.version, town.updated, post, random);
      break;
    case 'resolveEvent':
      decide(town, cmd, post);
      break;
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
    case 'roads':
      ensure(!roadError(town, cmd.roads));
      town.roads = cmd.roads.map(({ x, y }) => ({ x, y }));
      break;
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
      town.elapsed = 0;
      post(amount, '收取净收益');
      break;
    }
    case 'trainPet':
      ensure(town.petLevel < maxLevel);
      post(-petCost(town.petLevel), '培养宠物');
      town.petLevel++;
      break;
    case 'vault':
      ensure(town.vault < maxVault);
      post(-vaultCost(town.vault), '扩建金库');
      town.vault++;
      break;
    case 'harbor':
      ensure(town.sites.some(Boolean) && Number.isSafeInteger(harborCost(town.harbor + 1)));
      post(-harborCost(town.harbor), '升级码头');
      town.harbor++;
      break;
    case 'modernize':
    case 'improve': {
      const site = town.sites[cmd.plot];
      ensure(site && site.level < maxBuildingLevel);
      if (cmd.type === 'modernize') invest(town, improveCost(site.level), '升级' + siteName(site));
      else post(-improveCost(site.level), '升级' + siteName(site));
      site.level++;
      Object.assign(town, unlocked(town, site));
      break;
    }
    case 'pet':
      ensure(Object.hasOwn(petJobs, cmd.job));
      town.pet = cmd.job;
      break;
    case 'rotate': {
      const site = town.sites[cmd.plot];
      ensure(site);
      site.facing = turn(site.facing);
      break;
    }
    case 'settle':
    case 'build': {
      const facing = cmd.type === 'build' ? cmd.facing : undefined;
      ensure(facing === undefined || validFacing(facing));
      ensure(
        Object.hasOwn(plans, cmd.kind) &&
          canBuild(town, cmd.kind) &&
          !obstruction(town.sites, cmd.at, -1, town.fences, town.scenery, town.roads),
      );
      if (cmd.type === 'settle')
        invest(town, buildCost(town, cmd.kind), '建造' + plans[cmd.kind].name);
      else post(-buildCost(town, cmd.kind), '建造' + plans[cmd.kind].name);
      const site = newSite(town, cmd.at, cmd.kind);
      if (facing !== undefined) site.facing = facing;
      town.sites[freeIndex(town.sites)] = site;
      const newPlot = town.sites[current.sites.length];
      town.simulation.residents = residentsAfterBuilding(town, newPlot?.kind);
      if (cmd.type === 'settle') {
        town.roads = [...town.roads, ...cmd.added.map(({ x, y }) => ({ x, y }))];
        ensure(!roadError(town, town.roads));
      }
      break;
    }
    case 'arrange':
      applyArrangement(town, cmd);
      break;
    case 'move': {
      const site = town.sites[cmd.plot];
      ensure(site);
      if (cmd.facing !== undefined) {
        ensure(validFacing(cmd.facing));
        site.facing = cmd.facing;
      }
      if (typeof cmd.to === 'number') {
        const other = town.sites[cmd.to];
        ensure(Number.isInteger(cmd.to) && other && cmd.to !== cmd.plot);
        town.sites[cmd.to] = { ...other, x: site.x, y: site.y };
        town.sites[cmd.plot] = { ...site, x: other.x, y: other.y };
      } else {
        ensure(!obstruction(town.sites, cmd.to, cmd.plot, town.fences, town.scenery, town.roads));
        site.x = cmd.to.x;
        site.y = cmd.to.y;
      }
      break;
    }
    case 'remove': {
      const site = town.sites[cmd.plot];
      ensure(site);
      post(refund(site), '拆除' + siteName(site));
      town.sites[cmd.plot] = null;
      break;
    }
    case 'upgrade': {
      const site = town.sites[cmd.plot];
      ensure(site && !site.branch && (cmd.branch === 'solo' || cmd.branch === 'cluster'));
      post(-upgradeCost, '改建为' + plans[site.kind][cmd.branch]);
      site.branch = cmd.branch;
      break;
    }
    case 'hire':
    case 'train': {
      const level = town.levels[cmd.worker]!;
      ensure(cmd.type === 'hire' ? level === 0 : level > 0 && level < maxLevel);
      post(
        level ? -trainingCost(level) : -recruitCost,
        (level ? '培养' : '招募') + people[cmd.worker]!.name,
      );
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
