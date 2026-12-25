export type Color = 'rose' | 'gold' | 'mint' | 'blue' | 'violet';
export type Bubble = { id: number; color: Color };
type Point = { x: number; y: number };
export type Field = { balls: Bubble[]; shifted: boolean };
export const width = 400;
export const launcher = { x: width / 2, y: 470 };
export const limit = 110;
const radius = 20;
const columns = 10;

function offset(row: number, shifted: boolean) {
  return (row + Number(shifted)) % 2;
}

export function center(id: number, shifted: boolean): Point {
  const row = Math.floor(id / columns);
  return {
    x: radius * (1 + 2 * (id % columns) + offset(row, shifted)),
    y: radius + row * radius * Math.sqrt(3),
  };
}

export function validCell(id: number, shifted: boolean) {
  return (
    Number.isInteger(id) &&
    id >= 0 &&
    id < limit + columns &&
    center(id, shifted).x <= width - radius
  );
}

export function neighbors(id: number, shifted: boolean) {
  const row = Math.floor(id / columns);
  const col = id % columns;
  const side = offset(row, shifted);
  const adjacent: number[] = [];
  for (const r of [row - 1, row, row + 1]) {
    if (r < 0) continue;
    const first = r === row ? col - 1 : col + side - 1;
    const last = r === row ? col + 1 : col + side;
    for (let c = first; c <= last; c++) {
      if (c >= 0 && c < columns - offset(r, shifted) && r * columns + c !== id)
        adjacent.push(r * columns + c);
    }
  }
  return adjacent;
}

export function clampAngle(degrees: number) {
  return Math.max(-68, Math.min(68, degrees));
}

export function trace({ balls, shifted }: Field, degrees: number) {
  if (!Number.isFinite(degrees)) return null;
  const radians = (clampAngle(degrees) * Math.PI) / 180;
  let dx = Math.sin(radians);
  const dy = -Math.cos(radians);
  const path = [launcher];
  let from = launcher;
  let hit: Bubble | undefined;
  // Each segment ends at the first ball, ceiling or side wall.
  for (;;) {
    const wall = dx === 0 ? Infinity : ((dx < 0 ? radius : width - radius) - from.x) / dx;
    let distance = Math.min(wall, (radius - from.y) / dy);
    for (const ball of balls) {
      const point = center(ball.id, shifted);
      const x = point.x - from.x;
      const y = point.y - from.y;
      const along = x * dx + y * dy;
      const cross = x * dy - y * dx;
      const square = (2 * radius) ** 2 - cross ** 2;
      if (along <= 0 || square < 0) continue;
      const near = along - Math.sqrt(square);
      if (near >= 0 && near <= distance) {
        distance = near;
        hit = ball;
      }
    }
    from = { x: from.x + dx * distance, y: from.y + dy * distance };
    path.push(from);
    if (hit || distance < wall) break;
    dx = -dx;
  }
  const candidates = hit
    ? neighbors(hit.id, shifted)
    : Array.from({ length: columns - Number(shifted) }, (_, i) => i);
  const occupied = new Set(balls.map((ball) => ball.id));
  let id = -1;
  let closest = Infinity;
  for (const cell of candidates) {
    if (occupied.has(cell)) continue;
    const point = center(cell, shifted);
    const distance = Math.hypot(point.x - from.x, point.y - from.y);
    if (distance < closest) {
      id = cell;
      closest = distance;
    }
  }
  if (id < 0) return null;
  path.push(center(id, shifted));
  return { id, path };
}
