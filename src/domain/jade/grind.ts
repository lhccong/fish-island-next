import { brush, height, width, type Face, type Point } from './stone';

// Milestones are percentages of skin remaining.
export const offers = [80, 60, 40] as const;
export const finishAt = 90;
export function revealed(mask: Uint8Array, i: number) {
  return (mask[i >> 3]! & (1 << (i & 7))) !== 0;
}

// The swept circle fills gaps between pointer events. If a quote falls in this
// stroke, stop at the first cells touched, independent of pointer speed.
export function grind(
  face: Face,
  mask: Uint8Array,
  a: Point,
  b: Point,
  radius = brush,
  limit = Infinity,
) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const bottom = Math.min(height, Math.ceil(Math.max(a.y, b.y) + radius));
  const right = Math.min(width, Math.ceil(Math.max(a.x, b.x) + radius));
  const left = Math.max(0, Math.floor(Math.min(a.x, b.x) - radius));
  const hits: number[] = [];
  for (let y = Math.max(0, Math.floor(Math.min(a.y, b.y) - radius)); y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const i = y * width + x;
      if (!face.cells[i] || revealed(mask, i)) continue;
      const u = x + 0.5 - a.x,
        v = y + 0.5 - a.y;
      const t = lengthSquared ? Math.max(0, Math.min(1, (dx * u + dy * v) / lengthSquared)) : 0;
      if ((u - dx * t) ** 2 + (v - dy * t) ** 2 <= radius ** 2) hits.push(i);
    }
  }
  if (!hits.length || limit <= 0) return mask;
  if (hits.length > limit) {
    const length = Math.sqrt(lengthSquared);
    const distance = (i: number) => {
      const u = (i % width) + 0.5 - a.x,
        v = Math.floor(i / width) + 0.5 - a.y;
      const along = length ? (dx * u + dy * v) / length : 0;
      const r2 = u * u + v * v;
      if (r2 <= radius * radius) return Math.sqrt(r2) - radius;
      return along - Math.sqrt(Math.max(0, radius * radius - r2 + along * along));
    };
    hits.sort((i, j) => distance(i) - distance(j));
    hits.length = limit;
  }
  const next = mask.slice();
  for (const i of hits) next[i >> 3] = next[i >> 3]! | (1 << (i & 7));
  return next;
}

function valueOf(face: Face, count: number, sum: number, cracks: number) {
  const { stone, total } = face;
  const tone = count === 0 ? '未鉴定' : sum / count < 0.05 ? '灰白' : stone.hue;
  const quality = [0.18, 0.5, 1, 1.85, 3.6, 7][stone.quality]!;
  const exposed = quality * (0.24 * count + 4 * sum) * (tone === '帝王绿' ? 2 : 1);
  const gross = Math.max(100, Math.round((stone.price * (total - count + exposed)) / total));
  // First sight of a crack discounts the lot. Additional exposed length
  // increases the discount, up to 54% for the whole fracture.
  const loss = cracks ? Math.round(gross * (0.15 + (0.39 * cracks) / face.cracks)) : 0;
  return { value: gross - loss, loss, tone };
}

export function appraise(face: Face, mask: Uint8Array, passed = 0) {
  let count = 0,
    sum = 0,
    cracks = 0;
  for (let i = 0; i < face.cells.length; i++) {
    const value = face.cells[i]!;
    if (!value || !revealed(mask, i)) continue;
    count++;
    sum += Math.abs(value);
    if (value < 0) cracks++;
  }
  const full = valueOf(face, face.total, face.pigment, face.cracks);
  const next = offers[passed];
  const target = Math.ceil((face.total * (next === undefined ? finishAt : 100 - next)) / 100);
  const done = next === undefined && count >= target;
  const percent = done ? 100 : Math.floor((count * 100) / face.total);
  const live = done ? full : valueOf(face, count, sum, cracks);
  const offer =
    next !== undefined && count >= target ? Math.round(live.value * (1 - next / 500)) : null;
  return {
    ...live,
    percent,
    remaining: 100 - percent,
    offer,
    next,
    limit: target - count,
    done,
    full: full.value,
  };
}
