export type Point = { x: number; y: number };
export const world = { width: 1440, height: 960 };
export const center = { x: 780, y: 480 };

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// The original plot numbers retain their order when imported into the coastal village.
export const legacyLocations = [
  [622, 389],
  [728, 364],
  [858, 380],
  [964, 330],
  [591, 499],
  [720, 480],
  [827, 478],
  [939, 456],
  [615, 615],
  [721, 594],
  [853, 585],
  [971, 581],
].map(([x, y]) => ({ x: x!, y: y! }));

export const roadStep = 24;
export const buildingSize = 2 * roadStep;
export const buildingSpacing = buildingSize + roadStep;
export const linkDistance = 3 * buildingSpacing;
const tree = { width: roadStep, height: roadStep };
export const landscapes = {
  oak: { name: '橡树', ...tree },
  pine: { name: '松树', ...tree },
  maple: { name: '枫树', ...tree },
  peak: { name: '山峰', width: 124, height: 90 },
  lake: { name: '湖泊', width: 154, height: 118 },
  wheat: { name: '麦田', width: 86, height: 72 },
} as const;
export type Nature = keyof typeof landscapes;
export type Decor = Point & { kind: Nature };
export function overlaps(p: Point, w: number, h: number, item: Decor) {
  const shape = landscapes[item.kind];
  return (
    Math.abs(item.x - p.x) * 2 < shape.width + w && Math.abs(item.y - p.y) * 2 < shape.height + h
  );
}
export const dock = { x: 1068, y: 504 };
export function shore({ x, y }: Point) {
  const east = 1140 + 62 * Math.sin(y / 97) + 31 * Math.cos(y / 42) + 9 * Math.sin(y / 13);
  const north = 97 + 20 * Math.sin(x / 42) + 17 * Math.cos(x / 19);
  const west = 128 + 28 * Math.sin(y / 46) + 48 * Math.cos(y / 74);
  const south = 872 + 28 * Math.sin(x / 56) + 14 * Math.cos(x / 31);
  return Math.min(
    east - x,
    x - west,
    y - north,
    south - y,
    610 - Math.hypot((x - 672) * 0.94, (y - 480) * 1.23),
  );
}
export function boundary(p: Point, w: number, h: number) {
  if (!Number.isInteger(p.x) || !Number.isInteger(p.y)) return '位置无效';
  if (
    Math.abs(p.x - dock.x) < Math.max(36, w / 2 + 10) &&
    Math.abs(p.y - dock.y) < Math.max(42, h / 2 + 12)
  )
    return '码头通道';
  return shore(p) < Math.max(w, h) / 2 + 10 ? '岸边或水域' : null;
}
export function obstruction(sites: readonly (Point | null)[], p: Point, except = -1) {
  return (
    boundary(p, buildingSize, buildingSize) ??
    (sites.some(
      (s, i) =>
        s &&
        i !== except &&
        Math.abs(s.x - p.x) < buildingSize &&
        Math.abs(s.y - p.y) < buildingSize,
    )
      ? '离建筑太近'
      : null)
  );
}
export function freeIndex(sites: readonly (Point | null)[]) {
  const index = sites.indexOf(null);
  return index < 0 ? sites.length : index;
}
