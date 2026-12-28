import { roadHitsBuilding, roadHitsDecor } from './roads';
import type { Town } from './catalog';
import {
  buildingSize,
  shore,
  landscapes,
  boundary,
  overlaps,
  type Decor,
  distance,
  obstruction as landBlock,
  type Point,
} from './land';

export const fenceStep = 24;
export const materials = { wood: '木栅栏', stone: '石墙', hedge: '绿篱' } as const;
export type Fence = Point & { axis: 'x' | 'y'; style: keyof typeof materials };
type Lots = readonly (Point | null)[];
export function snap(p: Point) {
  const round = (n: number) => Math.round(n / fenceStep) * fenceStep;
  return { x: round(p.x), y: round(p.y) };
}
function between(f: Fence, offset: number) {
  return { x: f.x + (f.axis === 'x' ? offset : 0), y: f.y + (f.axis === 'y' ? offset : 0) };
}
function touches(f: Fence, p: Point) {
  const mid = between(f, fenceStep / 2);
  const half = buildingSize / 2;
  return (
    Math.abs(mid.x - p.x) < half + (f.axis === 'x' ? fenceStep / 2 : 0) &&
    Math.abs(mid.y - p.y) < half + (f.axis === 'y' ? fenceStep / 2 : 0)
  );
}
export function obstruction(
  sites: Lots,
  p: Point,
  except = -1,
  fences: readonly Fence[] = [],
  scenery: readonly Decor[] = [],
  roads: readonly Point[] = [],
) {
  return (
    landBlock(sites, p, except) ??
    (roads.some((r) => roadHitsBuilding(r, p)) ? '这里有道路' : null) ??
    (scenery.some((item) => overlaps(p, buildingSize, buildingSize, item)) ? '这里有景观' : null) ??
    (fences.some((f) => touches(f, p)) ? '这里有围栏' : null)
  );
}
export function fenceBlock(sites: Lots, p: Point, scenery: readonly Decor[] = []) {
  return (
    boundary(p, 8, 8) ??
    (scenery.some((item) => overlaps(p, 0, 0, item)) ? '这里有景观' : null) ??
    (sites.some(
      (s) => s && Math.abs(s.x - p.x) < buildingSize / 2 && Math.abs(s.y - p.y) < buildingSize / 2,
    )
      ? '离建筑太近'
      : null)
  );
}
const edge = (f: Fence) => [f.x, f.y, f.axis].join(',');
export function fenceError(sites: Lots, fences: readonly Fence[], scenery: readonly Decor[] = []) {
  if (!Array.isArray(fences)) return '围栏数据异常';
  const seen = new Set<string>();
  for (const f of fences) {
    if (
      !f ||
      !Number.isSafeInteger(f.x) ||
      !Number.isSafeInteger(f.y) ||
      f.x % fenceStep ||
      f.y % fenceStep ||
      !['x', 'y'].includes(f.axis) ||
      typeof f.style !== 'string' ||
      !Object.hasOwn(materials, f.style)
    )
      return '围栏数据异常';
    if (seen.has(edge(f))) return '围栏重叠';
    seen.add(edge(f));
    const block =
      fenceBlock(sites, f, scenery) ??
      fenceBlock(sites, between(f, 12), scenery) ??
      fenceBlock(sites, between(f, 24), scenery);
    if (block) return block;
    if (sites.some((s) => s && touches(f, s))) return '离建筑太近';
  }
  return null;
}
export function extendFence(
  fences: readonly Fence[],
  from: Point,
  to: Point,
  style: Fence['style'],
) {
  const a = snap(from),
    b = snap(to);
  const axis = Math.abs(a.x - b.x) >= Math.abs(a.y - b.y) ? 'x' : 'y';
  const end = { ...a, [axis]: b[axis] };
  const next = new Map(fences.map((f) => [edge(f), f]));
  for (let n = Math.min(a[axis], b[axis]); n < Math.max(a[axis], b[axis]); n += fenceStep) {
    const f = { ...a, [axis]: n, axis, style } as Fence;
    next.set(edge(f), f);
  }
  return { fences: [...next.values()], end };
}
export function removeFence(fences: readonly Fence[], p: Point) {
  let closest: Fence | undefined;
  let best = fenceStep;
  for (const f of fences) {
    const d = distance(p, between(f, fenceStep / 2));
    if (d < best) {
      closest = f;
      best = d;
    }
  }
  return fences.filter((f) => f !== closest);
}
type Board = Pick<Town, 'scenery' | 'fences' | 'roads'> & { sites: Lots };
function known(item: Decor) {
  return !!item && typeof item.kind === 'string' && Object.hasOwn(landscapes, item.kind);
}
export function decorError(town: Board, item: Decor, except = -1) {
  if (!known(item)) return '景观无效';
  const { width, height } = landscapes[item.kind];
  for (const dx of [-width / 2, 0, width / 2])
    for (const dy of [-height / 2, 0, height / 2])
      if (shore({ x: item.x + dx, y: item.y + dy }) < 6) return '岸边或水域';
  return (
    boundary(item, width, height) ??
    (town.roads.some((p) => roadHitsDecor(p, item)) ? '这里有道路' : null) ??
    (town.scenery.some((other, i) => i !== except && overlaps(item, width, height, other))
      ? '景观重叠'
      : null) ??
    (town.sites.some((s) => s && overlaps(s, buildingSize, buildingSize, item))
      ? '离建筑太近'
      : null) ??
    (town.fences.some((f) => [0, 12, 24].some((n) => overlaps(between(f, n), 0, 0, item)))
      ? '这里有围栏'
      : null)
  );
}
export function validScenery(town: Board) {
  return (
    Array.isArray(town.scenery) &&
    town.scenery.every(known) &&
    town.scenery.every((item, i) => !decorError(town, item, i))
  );
}
