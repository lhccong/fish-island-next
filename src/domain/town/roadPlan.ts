import { doorway } from './facing';
import type { Town } from './catalog';
import { distance, dock, world, type Point } from './land';
import { roadClearance, roadBlock, roadKey, roadSnap, roadStep } from './roads';

type Board = Pick<Town, 'sites' | 'scenery'> & { avoidRoad?: (p: Point) => boolean };
type Cell = Point & { paved: boolean; adjacent: Cell[]; corners: Cell[] };

function grid(board: Board, roads: readonly Point[]) {
  const paved = new Set(roads.map(roadKey));
  const cells = new Map<string, Cell>();
  for (let y = dock.y % roadStep; y < world.height; y += roadStep) {
    for (let x = dock.x % roadStep; x < world.width; x += roadStep) {
      const p = { x, y };
      if (roadBlock(board, p)) continue;
      const key = roadKey(p);
      if (!paved.has(key) && board.avoidRoad?.(p)) continue;
      cells.set(key, { ...p, paved: paved.has(key), adjacent: [], corners: [] });
    }
  }
  for (const cell of cells.values()) {
    const neighbor = (dx: number, dy: number) =>
      cells.get(roadKey({ x: cell.x + dx * roadStep, y: cell.y + dy * roadStep }));
    for (const dx of [-1, 1]) {
      const horizontal = neighbor(dx, 0);
      if (horizontal) cell.adjacent.push(horizontal);
      for (const dy of [-1, 1]) {
        const diagonal = neighbor(dx, dy);
        if (diagonal) cell.corners.push(diagonal);
      }
    }
    for (const dy of [-1, 1]) {
      const vertical = neighbor(0, dy);
      if (vertical) cell.adjacent.push(vertical);
    }
  }
  return cells;
}

// Each layer costs one new tile. Follow existing streets, including hand-drawn
// diagonals, in the same layer. New segments only run along the grid axes.
function branch(root: Cell, targets: Set<Cell>) {
  const previous = new Map<Cell, Cell | null>([[root, null]]);
  let layer = [root];
  while (layer.length) {
    const next: Cell[] = [];
    for (const cell of layer) {
      if (targets.has(cell)) {
        const path: Cell[] = [];
        for (let p: Cell | null = cell; p; p = previous.get(p)!) path.push(p);
        return path;
      }
      for (const neighbor of cell.adjacent) {
        if (previous.has(neighbor)) continue;
        previous.set(neighbor, cell);
        (neighbor.paved ? layer : next).push(neighbor);
      }
      if (cell.paved) {
        for (const corner of cell.corners) {
          if (!corner.paved || previous.has(corner)) continue;
          previous.set(corner, cell);
          layer.push(corner);
        }
      }
    }
    layer = next;
  }
  return [];
}

export function planRoads(board: Board, roads: readonly Point[]) {
  const sites = board.sites.flatMap((site, index) => (site ? [{ site, plot: index + 1 }] : []));
  const added: Point[] = [];
  const unreachable: number[] = [];
  const total = sites.length;
  if (!total) return { added, unreachable, total };
  const cells = grid(board, roads);
  const root = cells.get(roadKey(dock));
  const targets = new Map<number, Cell>();
  for (const { site, plot } of sites) {
    // The first row clear of the building must also meet its doorstep.
    const offset = roadClearance[site.facing ?? 0] + (roadStep - 1) / 2;
    const front = roadSnap(doorway(site, offset));
    const door = doorway(site);
    let target = cells.get(roadKey(front));
    // A legacy server disallows the first side tile by one unit. Extend the
    // doorstep only across clear ground, within the pedestrian boarding radius.
    if (
      !target &&
      board.avoidRoad?.(front) &&
      !roadBlock(board, front) &&
      (site.facing === 1 || site.facing === 3)
    ) {
      const outer = roadSnap(doorway(site, offset + roadStep));
      if (distance(door, outer) < roadStep * 1.65) target = cells.get(roadKey(outer));
    }
    let nearest = target ? distance(door, target) : roadStep * 1.65;
    for (const p of roads) {
      const d = distance(door, p);
      if (d >= nearest) continue;
      nearest = d;
      target = cells.get(roadKey(p));
    }
    if (target) targets.set(plot, target);
    else unreachable.push(plot);
  }
  while (root && targets.size) {
    const path = branch(root, new Set(targets.values()));
    if (!path.length) break;
    for (const [plot, target] of targets) if (target === path[0]) targets.delete(plot);
    for (const cell of path.reverse()) {
      if (cell.paved) continue;
      cell.paved = true;
      added.push({ x: cell.x, y: cell.y });
    }
  }
  unreachable.push(...targets.keys());
  return { added, unreachable, total };
}
