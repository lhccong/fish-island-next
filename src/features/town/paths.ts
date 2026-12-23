import { drawFences } from './fenceArt';
import {
  type Fence,
  shore,
  distance,
  dock,
  world,
  landscapes,
  type Decor,
  type Site,
  type Point,
} from '@/domain/town';
const step = 12;
const cols = world.width / step;
const count = (cols * world.height) / step;
const index = ({ x, y }: Point) => Math.round(y / step) * cols + Math.round(x / step);
const position = (id: number) => ({ x: (id % cols) * step, y: Math.floor(id / cols) * step });
const directions = [1, -1, cols, -cols, cols + 1, cols - 1, 1 - cols, -cols - 1];
const mask = Uint8Array.from({ length: count }, (_, i) => (shore(position(i)) < 13 ? 1 : 0));
export function streets(sites: readonly (Site | null)[], scenery: readonly Decor[] = []) {
  const homes = sites.flatMap((s, id) =>
    s ? [{ id, x: s.x, y: s.y + 29, worker: s.worker }] : [],
  );
  const blocked = mask.slice();
  for (const item of scenery) {
    const { width, height } = landscapes[item.kind];
    for (let x = Math.ceil((item.x - width / 2 - 5) / step); x * step < item.x + width / 2 + 5; x++)
      for (
        let y = Math.ceil((item.y - height / 2 - 5) / step);
        y * step < item.y + height / 2 + 5;
        y++
      )
        blocked[y * cols + x] = 1;
  }
  for (const home of homes) {
    const middle = index({ ...home, y: home.y - 29 });
    for (let i = -1; i <= 1; i++) for (let j = -2; j <= 2; j++) blocked[middle + i * cols + j] = 1;
  }
  const network = new Set([index(dock)]);
  const paths: { id: number; points: Point[]; worker: number | null }[] = [];
  for (const home of homes.sort((a, b) => distance(a, dock) - distance(b, dock))) {
    const start = index(home);
    const queue = [start];
    const previous = new Int32Array(count).fill(-1);
    previous[start] = start;
    let node = start;
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i]!;
      if (network.has(current)) {
        node = current;
        break;
      }
      for (const dir of directions) {
        const next = current + dir;
        if (!blocked[next] && previous[next] === -1) {
          queue.push(next);
          previous[next] = current;
        }
      }
    }
    const points = [position(node)];
    network.add(node);
    while (node !== start) {
      node = previous[node]!;
      network.add(node);
      points.push(position(node));
    }
    points.push({ x: home.x, y: home.y - 10 });
    paths.push({ id: home.id, points: points.reverse(), worker: home.worker });
  }
  return paths;
}
export function drawVillage(
  ctx: CanvasRenderingContext2D,
  paths: ReturnType<typeof streets>,
  fences: readonly Fence[],
) {
  ctx.clearRect(0, 0, world.width / 2, world.height / 2);
  ctx.imageSmoothingEnabled = false;
  drawFences(ctx, fences);
  for (const [color, r] of [
    ['#849748', 5],
    ['#bf9557', 4],
    ['#d7af6c', 3],
    ['#e6bf7c', 2],
  ] as const) {
    ctx.fillStyle = color;
    for (const { points } of paths)
      points.forEach((p, i) => {
        if (!i) return;
        const a = points[i - 1]!;
        for (let t = 0; t <= 8; t++) {
          const x = Math.round((a.x + ((p.x - a.x) * t) / 8) / 2),
            y = Math.round((a.y + ((p.y - a.y) * t) / 8) / 2);
          ctx.fillRect(x - r, y - r, r * 2 + 1, r * 2 + 1);
        }
      });
  }
  for (const { points } of paths)
    for (const p of points) {
      ctx.fillStyle = '#bd945f';
      ctx.fillRect(
        Math.floor(p.x / 2) - 2,
        Math.floor(p.y / 2) + Math.floor(2 * Math.sin(p.x + p.y)),
        2,
        1,
      );
    }
}
