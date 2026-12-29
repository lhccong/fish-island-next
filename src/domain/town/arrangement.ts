import type { Command, Town } from './catalog';
import { doorway } from './facing';
import { obstruction } from './fences';
import { buildingSize, roadStep, world, type Point } from './land';
import { planRoads } from './roadPlan';
import { buildingSnap, roadBlock, roadError, roadKey, roadSnap } from './roads';

type Arrangement = Extract<Command, { type: 'arrange' }>;
const spacing = buildingSize + roadStep;

export function applyArrangement(town: Town, { positions, added, replaceRoads }: Arrangement) {
  const occupied = town.sites.filter((s) => s !== null);
  if (!occupied.length || positions.length !== occupied.length) throw new Error('铺位已变化');
  // Validate the final layout together. A destination can be another shop's old footprint.
  occupied.forEach((site, i) => {
    const p = positions[i]!;
    if (roadKey(buildingSnap(p)) !== roadKey(p)) throw new Error('建筑未对齐');
    site.x = p.x;
    site.y = p.y;
  });
  town.roads = [
    ...(replaceRoads === true ? [] : town.roads),
    ...added.map(({ x, y }) => ({ x, y })),
  ];
  if (
    occupied.some((s, i) => obstruction(occupied, s, i, town.fences, town.scenery)) ||
    roadError(town, town.roads)
  )
    throw new Error('整理位置不可用');
}

function vacantLots(town: Town) {
  const lots = new Map<string, Point>();
  const start = buildingSnap({ x: 0, y: 0 });
  for (let y = start.y; y < world.height; y += roadStep) {
    for (let x = start.x; x < world.width; x += roadStep) {
      const p = { x, y };
      if (!obstruction([], p, -1, town.fences, town.scenery, town.roads)) lots.set(roadKey(p), p);
    }
  }
  return lots;
}

export function planArrangement(town: Town, options?: { replaceRoads: true }) {
  if (options?.replaceRoads) town = { ...town, roads: [] };
  const shops = town.sites.flatMap((site, plot) => (site ? [{ site, plot }] : []));
  if (!shops.length) return null;
  // Keep the relative order within each row, even for older free-position saves.
  const columns = shops.length === 3 ? 3 : Math.ceil(Math.sqrt(shops.length));
  shops.sort((a, b) => a.site.y - b.site.y || a.site.x - b.site.x);
  const rows = Math.ceil(shops.length / columns);
  const order = Array.from({ length: rows }, (_, i) =>
    shops.slice(i * columns, (i + 1) * columns).sort((a, b) => a.site.x - b.site.x),
  ).flat();
  const lots = vacantLots(town);
  const land = { sites: [], scenery: town.scenery };
  const paved = new Set(town.roads.map(roadKey));
  let best = Infinity;
  let result: Town['sites'] | null = null;
  // Try every legal origin. Skip obstructed cells, preferring compact rows near the old shops.
  for (const origin of lots.values()) {
    let cost = 0;
    const sites = town.sites.slice();
    let i = 0;
    for (let cell = 0; i < order.length && cost < best; cell++) {
      const x = origin.x + (cell % columns) * spacing;
      const y = origin.y + Math.floor(cell / columns) * spacing;
      if (y >= world.height) break;
      const point = lots.get(roadKey({ x, y }));
      const { site, plot } = order[i]!;
      const front = roadSnap(doorway({ ...site, x, y }, spacing / 2));
      if (!point || roadBlock(land, front)) {
        if (!cell) break;
        cost += spacing ** 2 * 4;
        continue;
      }
      cost += (x - site.x) ** 2 + (y - site.y) ** 2;
      if (paved.size && !paved.has(roadKey(front))) cost += roadStep ** 2;
      sites[plot] = { ...site, x, y };
      i++;
    }
    if (i === order.length && cost < best) {
      best = cost;
      result = sites;
    }
  }
  if (!result) return null;
  const sites = result;
  const positions = sites.flatMap((s) => (s ? [{ x: s.x, y: s.y }] : []));
  const moved = sites.filter((s, i) => s && roadKey(s) !== roadKey(town.sites[i]!)).length;
  const routes =
    options?.replaceRoads || (moved && town.roads.length)
      ? planRoads({ sites, scenery: town.scenery }, town.roads)
      : null;
  if (routes?.unreachable.length) return null;
  const added = routes?.added ?? [];
  const command: Arrangement = { type: 'arrange', positions, added, ...options };
  return { sites, roads: [...town.roads, ...added], moved, command };
}
