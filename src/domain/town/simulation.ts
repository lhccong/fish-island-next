import { civilization, civilizations, type CivilizationId } from './civilizations';
import type { Town, Kind } from './catalog';
import { fleet, copyIslands, newIslands, validIslands, sail, type Islands } from './archipelago';
import { earningTime } from './economy';

export const shiftMs = 20000;
export const policies = { off: '暂停', grow: '自治建设', trade: '优先贸易' } as const;
export type Policy = keyof typeof policies;
export type Simulation = {
  map: CivilizationId;
  islands: Islands;
  policy: Policy;
  hold: boolean;
  shift: number;
  carry: number;
  residents: number;
  food: number;
  wood: number;
  goods: number;
  fund: number;
  sold: number;
  income: number;
  arrived: boolean;
  lastProject: string;
};
const foundingResidents = 3;
const maxResidents = 24;

export function residentsAfterBuilding(town: Town, newPlot?: Kind) {
  const housing = civilization(town.simulation.map).housing;
  const newcomers = (kind: Kind) => (housing.includes(kind) ? 2 : 1);
  const baseline = town.sites.reduce(
    (total, site) => total + (site ? newcomers(site.kind) : 0),
    foundingResidents,
  );
  const settled = town.simulation.residents + (newPlot ? newcomers(newPlot) : 0);
  return Math.min(maxResidents, Math.max(baseline, settled));
}

export function newSimulation(): Simulation {
  return {
    map: 'coast',
    islands: newIslands(),
    policy: 'off',
    hold: false,
    shift: 0,
    carry: 0,
    residents: foundingResidents,
    food: 8,
    wood: 4,
    goods: 0,
    fund: 0,
    sold: 0,
    income: 0,
    arrived: false,
    lastProject: '',
  };
}
export function validSimulation(s: Simulation) {
  return (
    !!s &&
    typeof s.map === 'string' &&
    Object.hasOwn(civilizations, s.map) &&
    validIslands(s.islands) &&
    typeof s.hold === 'boolean' &&
    typeof s.policy === 'string' &&
    Object.hasOwn(policies, s.policy) &&
    [s.shift, s.carry, s.residents, s.food, s.wood, s.goods, s.fund, s.sold, s.income].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) &&
    s.carry < shiftMs &&
    s.residents >= foundingResidents &&
    s.residents <= maxResidents &&
    s.food <= 120 &&
    s.wood <= 120 &&
    s.goods <= 120 &&
    typeof s.arrived === 'boolean' &&
    typeof s.lastProject === 'string' &&
    s.lastProject.length <= 32
  );
}
export function production(town: Town) {
  const profile = civilization(town.simulation.map);
  const sites = town.sites.filter((s) => s !== null);
  const output = (kinds: Kind[]) =>
    sites.reduce(
      (n, s) =>
        n + (kinds.includes(s.kind) ? 1 + Number(s.worker !== null) + Math.floor(s.level / 3) : 0),
      0,
    );
  return {
    crops: output(profile.crops),
    timber: output(profile.timber),
    workshops: output(profile.workshops),
    markets: output(profile.markets),
    housing: Math.min(maxResidents, 4 + sites.length * 2 + output(profile.housing) * 2),
  };
}

export function workPlan(s: Simulation, works: ReturnType<typeof production>) {
  const profile = civilization(s.map);
  const weather = profile.weather[s.shift % profile.weather.length]!;
  const network = fleet(s);
  const night = s.shift % 8 >= 6;
  const price =
    profile.prices[Math.floor(s.shift / 2) % profile.prices.length]! + Math.min(4, works.markets);
  const rest = night ? Math.floor(s.residents / 3) : 0;
  const active = s.residents - rest;
  const foragers = Math.min(
    active - 1,
    Math.ceil(s.residents / 3) + Number(s.food < s.residents * 2),
  );
  const cutters = Math.min(
    active - foragers,
    Math.max(1, Math.floor(active / 3) + Number(s.policy === 'grow' && s.wood < 10)),
  );
  const artisans = active - foragers - cutters;
  const meals = Math.ceil(s.residents / 2);
  const harvest = network.food + 1 + foragers * 3 + works.crops + Number(weather === '雨') * 2;
  const lumber = network.wood + cutters * 3 + works.timber;
  const batches = Math.min(
    1 + artisans + works.workshops,
    Math.floor(Math.max(0, s.food + harvest - meals - (s.policy === 'grow' ? 6 : 0)) / 2),
    s.wood + lumber,
  );
  const shipped =
    s.hold && price < profile.targetPrice
      ? 0
      : Math.min(
          s.goods + batches + network.goods,
          (s.policy === 'trade' ? 4 : 2) +
            Number(network.league) * 3 +
            works.markets +
            Number(weather === '海风'),
        );
  return {
    network,
    weather,
    night,
    price,
    rest,
    foragers,
    cutters,
    artisans,
    meals,
    harvest,
    lumber,
    batches,
    shipped,
  };
}

export function simulate(town: Town, now: number) {
  const s = { ...town.simulation, islands: copyIslands(town.simulation.islands) };
  if (s.policy === 'off') return s;
  const elapsed = s.carry + earningTime(town, now);
  const count = Math.floor(elapsed / shiftMs);
  s.carry = elapsed % shiftMs;
  if (!count) return s;
  const works = production(town);
  for (let i = 0; i < count; i++) {
    const w = workPlan(s, works);
    s.food = Math.min(120, s.food + w.harvest - w.meals - 2 * w.batches);
    s.wood = Math.min(120, s.wood + w.lumber - w.batches);
    s.goods = Math.min(120, s.goods + w.batches + w.network.goods - w.shipped);
    s.sold = w.shipped;
    s.income = w.shipped * w.price;
    s.fund += s.income;
    sail(s, w.network);
    s.shift++;
    s.arrived = s.shift % 4 === 0 && s.residents < works.housing && s.food >= 6 && s.wood >= 4;
    if (s.arrived) {
      s.food -= 6;
      s.wood -= 4;
      s.residents++;
    }
  }
  return s;
}
