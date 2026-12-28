import {
  buildingSize,
  dock,
  landscapes,
  overlaps,
  roadStep,
  shore,
  type Nature,
  type Point,
  type Decor,
} from './land';
import type { Town } from './catalog';

export { roadStep };
export const roadKey = ({ x, y }: Point) => x + ',' + y;
function alignGrid(p: Point, offset: number): Point {
  const align = (v: number, origin: number) =>
    origin + Math.round((v - origin) / roadStep) * roadStep;
  return { x: align(p.x, dock.x + offset), y: align(p.y, dock.y + offset) };
}
export const roadSnap = (p: Point) => alignGrid(p, 0);
export const buildingSnap = (p: Point) => alignGrid(p, roadStep / 2);
export function decorSnap(p: Point, kind: Nature) {
  return landscapes[kind].width === roadStep ? roadSnap(p) : p;
}

// Fill gaps between pointer samples so that fast strokes and two taps use the same grid.
export function roadLine(from: Point, to: Point) {
  const a = roadSnap(from),
    b = roadSnap(to);
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const n = Math.max(Math.abs(dx), Math.abs(dy)) / roadStep;
  if (!n) return [a];
  return Array.from({ length: n + 1 }, (_, i) =>
    roadSnap({ x: a.x + (dx * i) / n, y: a.y + (dy * i) / n }),
  );
}
const clearance = (buildingSize + roadStep) / 2;
// Old free-position shops can already have a street 28 units south of the door.
// On the grid the nearest outside row is 36 units away on every side.
export const roadClearance = [28, clearance, clearance, clearance] as const;
export function roadHitsBuilding(p: Point, s: Point) {
  const dy = p.y - s.y;
  const [south, west, north, east] = roadClearance;
  const dx = p.x - s.x;
  return dx > -west && dx < east && dy > -north && dy < south;
}
export function roadHitsDecor(p: Point, item: Decor) {
  return overlaps(p, roadStep - 2, roadStep - 2, item);
}
type Board = Pick<Town, 'scenery'> & { sites: readonly (Point | null)[] };
export function roadBlock(board: Board, p: Point) {
  if (
    !p ||
    !Number.isSafeInteger(p.x) ||
    !Number.isSafeInteger(p.y) ||
    roadKey(roadSnap(p)) !== roadKey(p)
  )
    return '路面位置无效';
  if (p.x > dock.x && Math.abs(p.y - dock.y) < 36) return '码头通道';
  if (shore(p) < 20) return '岸边或水域';
  if (board.sites.some((s) => s && roadHitsBuilding(p, s))) return '离建筑太近';
  if (board.scenery.some((item) => roadHitsDecor(p, item))) return '这里有景观';
  return null;
}
export function roadError(board: Board, roads: readonly Point[]) {
  if (!Array.isArray(roads)) return '道路存档异常';
  const seen = new Set<string>();
  for (const p of roads) {
    const block = roadBlock(board, p);
    if (block) return block;
    const key = roadKey(p);
    if (seen.has(key)) return '路面重复';
    seen.add(key);
  }
  return null;
}
