import { people, plans, type Town, type Site, type Kind } from './catalog';
import { projectIncome } from './events';
import { distance, linkDistance, freeIndex } from './land';

export const improveCost = (level: number) => 220 * level ** 2;
export const petCost = (level: number) => 400 * level ** 2;
export const harborCost = (rank: number) => 6000 * (rank + 1) ** 2;
export const vaultCost = (rank: number) => 2400 * (rank + 1) ** 2;
export const vaultHours = (rank: number) => 6 + rank * 2;
export const capacity = (town: Town) => vaultHours(town.vault) * 3600000;
export const refund = (site: Site) => plans[site.kind].cost / 2;

// A vacant slot has already been paid for, even after demolition.
export function expansionFee(town: Town) {
  const n = town.sites.length;
  if (n < 2 || freeIndex(town.sites) < n) return 0;
  const extra = n - 1;
  return 360 * extra ** 2 + 40 * extra ** 3;
}
export const buildCost = (town: Town, kind: Kind) => plans[kind].cost + expansionFee(town);

export function shop(town: Town, site: Site) {
  const plan = plans[site.kind];
  const links = Math.min(
    3,
    town.sites.filter(
      (other) => other?.kind === plan.partner && distance(other, site) <= linkDistance,
    ).length,
  );
  const employee = site.worker;
  const wages = employee === null ? 0 : town.levels[employee]!;
  const labor = wages * (employee !== null && people[employee]!.sector === plan.sector ? 3 : 2);
  const maintenance = plan.rate / 2 + site.level - 1;
  const branch = site.branch === 'solo' ? 5 : site.branch === 'cluster' ? 4 * links : 0;
  const gross =
    plan.rate + (site.level - 1) * 3 + Math.floor(site.level / 5) * 3 + labor + links * 2 + branch;
  return { links, gross, maintenance, wages, net: gross - maintenance - wages };
}
export function revenue(town: Town, plot: number) {
  const site = town.sites[plot];
  return site ? shop(town, site).net : 0;
}
export function petBonus(town: Town) {
  const bonus = town.petLevel - 1;
  if (town.pet === 'roam') return bonus + 2;
  if (town.pet === 'help')
    return (
      bonus +
      Math.max(
        1,
        Math.ceil(
          town.sites.reduce((sum, s) => sum + (s?.worker != null ? town.levels[s.worker]! : 0), 0) /
            2,
        ),
      )
    );
  return (
    bonus +
    Math.max(
      1,
      town.sites.filter((s) => s && ['度假', '商业'].includes(plans[s.kind].sector)).length,
    )
  );
}
export function budget(town: Town) {
  let gross = 0,
    maintenance = 0,
    wages = 0;
  const sectors = new Set<string>();
  for (const site of town.sites) {
    if (!site) continue;
    const line = shop(town, site);
    gross += line.gross;
    wages += line.wages;
    maintenance += line.maintenance;
    sectors.add(plans[site.kind].sector);
  }
  const harborGain = sectors.size * 3;
  const harbor = town.harbor * harborGain;
  const pet = petBonus(town);
  const projects = projectIncome(town.story);
  return {
    gross,
    maintenance,
    wages,
    pet,
    harbor,
    harborGain,
    projects,
    net: projects + gross + pet + harbor - maintenance - wages,
  };
}
export const rate = (town: Town) => budget(town).net;
export const earningTime = (town: Town, now: number) =>
  Math.min(capacity(town) - town.elapsed, Math.max(0, now - town.updated));
export const accrued = (town: Town, now: number) =>
  (Math.round(town.pending * 60000) + rate(town) * earningTime(town, now)) / 60000;
