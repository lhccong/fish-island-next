import {
  buildingSize,
  distance,
  doorway,
  orient,
  type OrientedPoint,
  roadKey,
  roadStep,
  world,
  type Fence,
  type Site,
  type Point,
} from '@/domain/town';
import { drawFences } from './fenceArt';

const directions = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
] as const;
function network(roads: readonly Point[], closed?: Point | null) {
  const lookup = new Map(roads.map((p) => [roadKey(p), p]));
  // A flooded corner still blocks the diagonal shortcut across the grass.
  const blocked = closed && lookup.get(roadKey(closed));
  const graph = new Map<Point, Point[]>();
  for (const p of roads) {
    if (p === blocked) continue;
    const near = (dx: number, dy: number) =>
      lookup.get(roadKey({ x: p.x + dx * roadStep, y: p.y + dy * roadStep }));
    const neighbors = [];
    for (const [dx, dy] of directions) {
      const q = near(dx, dy);
      if (!q || q === blocked || (dx && dy && (near(dx, 0) || near(0, dy)))) continue;
      neighbors.push(q);
    }
    graph.set(p, neighbors);
  }
  return graph;
}

// Keep a direct route between paired shops, or to the far end of a single shop's street.
function itinerary(graph: Map<Point, Point[]>, start: Point, target?: Point) {
  const previous = new Map<Point, Point>([[start, start]]);
  const queue = [start];
  let end = start;
  for (const node of queue) {
    end = node;
    if (node === target && node !== start) break;
    for (const next of graph.get(node) ?? []) {
      if (previous.has(next)) continue;
      previous.set(next, node);
      queue.push(next);
    }
  }
  const pending = [end];
  while (end !== start) {
    end = previous.get(end)!;
    pending.push(end);
  }

  // Reserve the direct route, then take every side street before continuing along it.
  // Tracking edges (not just tiles) includes the closing segment of each loop.
  const used = new Map<Point, Set<Point>>();
  function mark(a: Point, b: Point) {
    if (!used.has(a)) used.set(a, new Set());
    if (!used.has(b)) used.set(b, new Set());
    used.get(a)!.add(b);
    used.get(b)!.add(a);
  }
  for (let i = 1; i < pending.length; i++) mark(pending[i - 1]!, pending[i]!);

  const route: Point[] = [];
  while (pending.length) {
    const here = pending.pop()!;
    route.push(here);
    const next = graph.get(here)?.find((p) => !used.get(here)?.has(p));
    if (next) {
      mark(here, next);
      pending.push(here, next);
    }
  }
  return route;
}

export function streets(
  sites: readonly (Site | null)[],
  roads: readonly Point[] = [],
  closed?: Point | null,
) {
  const graph = network(roads, closed);
  const doors = sites.flatMap((s, id) => {
    if (!s) return [];
    const door = doorway(s);
    let nearest = roadStep * 1.65;
    let start: Point | undefined;
    for (const p of graph.keys()) {
      const d = distance(door, p);
      if (d < nearest) {
        start = p;
        nearest = d;
      }
    }
    return [{ door, start, id, worker: s.worker }];
  });
  const workers = doors
    .filter((d) => d.worker !== null && d.start)
    .sort((a, b) => a.worker! - b.worker!);
  // Walk the same route in opposite directions so pairs can still meet for a chat.
  const paired = new Map<number, Point[]>();
  return doors.map((entry) => {
    const { id, worker, door, start } = entry;
    if (!start) return { id, worker, points: [door] };
    const pair = workers.indexOf(entry);
    const partner = pair < 0 ? undefined : workers[pair ^ 1];
    const points = paired.get(id) ?? itinerary(graph, start, partner?.start);
    if (partner && points.at(-1) === partner.start && !paired.has(id))
      paired.set(partner.id, points.slice().reverse());
    return { id, worker, points };
  });
}

const roadRadius = 4;
const roadLayers = [
  ['#849748', 5],
  ['#bf9557', roadRadius],
  ['#d7af6c', 3],
  ['#e6bf7c', 2],
] as const;

// Bridge the transparent inset at the foot of the sprite and the grass
// directly in front of the door, never add tiles to the walkable network.
export function doorstep(building: OrientedPoint, roads: readonly Point[]) {
  // Work in the south-facing frame for all four entrances.
  const inverse = ([0, 3, 2, 1] as const)[building.facing ?? 0];
  const site = orient(building, inverse);
  const sill = site.y + buildingSize / 2;
  const edge = roadRadius * 2;
  let street: Point | undefined;
  for (const road of roads) {
    const p = inverse ? orient(road, inverse) : road;
    if (
      Math.abs(p.x - site.x) > roadStep / 2 ||
      p.y < sill ||
      p.y - edge > sill + roadStep + (inverse ? 4 : 0)
    )
      continue;
    if (!street || p.y < street.y) street = p;
  }
  if (!street || street.y - edge <= sill) return null;
  return {
    x: Math.floor(site.x / 2),
    top: Math.floor((sill - 6) / 2),
    bottom: street.y / 2,
    end: street.x / 2,
  };
}

export function drawVillage(
  ctx: CanvasRenderingContext2D,
  roads: readonly Point[],
  fences: readonly Fence[],
  sites: readonly (OrientedPoint | null)[],
) {
  ctx.clearRect(0, 0, world.width / 2, world.height / 2);
  ctx.imageSmoothingEnabled = false;
  drawFences(ctx, fences);
  const graph = network(roads);
  const entrances = sites.map((s) => s && { join: doorstep(s, roads), facing: s.facing ?? 0 });
  // Draw across each join before filling the next colour so intersections have no seams.
  for (const [color, r] of roadLayers) {
    ctx.fillStyle = color;
    for (const entry of entrances) {
      if (!entry?.join) continue;
      const { x, top, bottom, end } = entry.join;
      if (entry.facing) {
        ctx.save();
        ctx.rotate((entry.facing * Math.PI) / 2);
      }
      const half = r - 1;
      ctx.fillRect(x - half, top, 2 * half + 1, bottom - top);
      ctx.fillRect(
        Math.min(x, end) - half,
        bottom - half,
        Math.abs(x - end) + 2 * half + 1,
        2 * half + 1,
      );
      if (entry.facing) ctx.restore();
    }
    for (const [p, neighbors] of graph) {
      const x = p.x / 2,
        y = p.y / 2;
      ctx.fillRect(x - r, y - r, 2 * r + 1, 2 * r + 1);
      for (const q of neighbors) {
        if (q.y < p.y || (q.y === p.y && q.x < p.x)) continue;
        const dx = Math.sign(q.x - p.x),
          dy = Math.sign(q.y - p.y);
        for (let t = 1; t < roadStep / 2; t++)
          ctx.fillRect(x + dx * t - r, y + dy * t - r, 2 * r + 1, 2 * r + 1);
      }
    }
  }
  for (const { x, y } of roads) {
    ctx.fillStyle = '#bd945f';
    ctx.fillRect(x / 2 - 2, y / 2 + Math.floor(2 * Math.sin(x + y)), 2, 1);
    ctx.fillStyle = '#f4d490';
    ctx.fillRect(x / 2 + 2, y / 2 + 1, 1, 1);
  }
}
