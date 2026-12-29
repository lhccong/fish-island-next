import { civilization } from './civilizations';
import { plans, type Town, type Kind } from './catalog';
import { nextSlot } from './permits';
import { buildCost, improveCost } from './economy';
import { obstruction } from './fences';
import { planRoads } from './roadPlan';
import { avoidRoad, crowded } from './clearance';
import { distance, freeIndex, linkDistance, type Point } from './land';
import { buildingSnap, roadBlock, roadKey, roadSnap, roadStep } from './roads';

export type Project =
  { type: 'settle'; kind: Kind; at: Point; added: Point[] } | { type: 'modernize'; plot: number };
export const timberCost = 8;

export function invest(town: Town, price: number, label: string) {
  const s = town.simulation;
  if (s.policy !== 'grow' || s.wood < timberCost || s.fund < price)
    throw new Error('暂无足够的自治建设资源');
  s.wood -= timberCost;
  s.fund -= price;
  s.lastProject = label + ' · ' + price + ' 金';
}

function lots(town: Town, streets: Point[], focus: Point | undefined) {
  const plots = civilization(town.simulation.map).plots.map(buildingSnap);
  const sites = town.sites.flatMap((site) => (site ? [site] : []));
  if (!sites.length && !streets.length) return plots;

  // A new shop faces south. Try street frontages and the surrounding neighbourhood.
  const candidates = new Map<string, Point>();
  const offer = (p: Point) => candidates.set(roadKey(p), p);
  for (const p of streets) offer({ x: p.x - roadStep / 2, y: p.y - 1.5 * roadStep });
  for (const site of sites) {
    const p = buildingSnap(site);
    for (let dx = -linkDistance; dx <= linkDistance; dx += roadStep)
      for (let dy = -linkDistance; dy <= linkDistance; dy += roadStep)
        offer({ x: p.x + dx, y: p.y + dy });
  }
  plots.forEach(offer);
  const paved = new Set(town.roads.map(roadKey));
  const network = new Set(streets.map(roadKey));
  return [...candidates.values()]
    .map((at) => {
      const front = roadSnap({ x: at.x, y: at.y + 1.5 * roadStep });
      const key = roadKey(front);
      const gap = focus
        ? distance(at, focus)
        : sites.length
          ? Math.min(...sites.map((s) => distance(at, s)))
          : 0;
      const street = paved.has(key) ? 0 : network.has(key) ? 1 : 2;
      return { at, front, gap, street, outside: Number(gap > linkDistance) };
    })
    .sort((a, b) => a.outside - b.outside || a.street - b.street || a.gap - b.gap)
    .filter(({ front }) => !roadBlock(town, front))
    .map(({ at }) => at);
}

export function development(town: Town, preferredPlot = -1, preferSpace = false) {
  const map = civilization(town.simulation.map);
  const missing = map.industries.filter((k) => !town.sites.some((s) => s?.kind === k));
  const preferred = town.sites[preferredPlot];
  const partner = [preferred, ...town.sites].find(
    (site) => site && missing.includes(plans[site.kind].partner),
  );
  const kind = partner ? plans[partner.kind].partner : missing[0];
  if (!kind) return null;
  const { used, candidate, level } = nextSlot(town);
  if (used >= town.slots) {
    const plot = preferred && preferred.level < level ? preferredPlot : candidate;
    const site = town.sites[plot];
    if (!site) return null;
    return {
      label: '升级' + plans[site.kind].name,
      cost: improveCost(site.level),
      command: { type: 'modernize', plot } as Project,
    };
  }
  const cost = buildCost(town, kind);
  const label = '建造' + plans[kind].name;
  const focus = partner ?? preferred ?? undefined;
  const spaced = preferSpace && settlement(town, kind, focus, true);
  const command = spaced || settlement(town, kind, focus, false);
  const linked = command && partner && distance(command.at, partner) <= linkDistance;
  return { label: linked ? label + ' · 联动' + plans[partner.kind].name : label, cost, command };
}

function settlement(town: Town, kind: Kind, focus: Point | undefined, spaced: boolean) {
  const sites = town.sites.slice();
  const board = {
    sites,
    scenery: town.scenery,
    ...(spaced && { avoidRoad: avoidRoad(sites, town.scenery) }),
  };
  const base = planRoads(board, town.roads);
  const streets = [...town.roads, ...base.added];
  const id = freeIndex(sites);
  for (const at of lots(town, streets, focus)) {
    if (obstruction(town.sites, at, -1, town.fences, town.scenery, streets)) continue;
    if (spaced && crowded(town, streets, at)) continue;
    sites[id] = { ...at, kind, level: 1, worker: null, branch: null };
    const route = planRoads(board, streets);
    if (route.unreachable.some((plot) => !base.unreachable.includes(plot))) continue;
    const added = [...base.added, ...route.added];
    return { type: 'settle' as const, kind, at, added };
  }
  return null;
}
