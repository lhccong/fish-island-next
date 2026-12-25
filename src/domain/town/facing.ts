import type { Point } from './land';

export type Facing = 0 | 1 | 2 | 3;
export type OrientedPoint = Point & { facing?: Facing };
export const facingNames = ['南', '西', '北', '东'] as const;
export const validFacing = (value: unknown): value is Facing =>
  value === 0 || value === 1 || value === 2 || value === 3;
export const turn = (value: Facing = 0): Facing => ((value + 1) % 4) as Facing;

// Keep the original south-facing artwork upright. Rotate offsets in map space.
export function orient({ x, y }: Point, facing: Facing): Point {
  switch (facing) {
    case 1:
      return { x: -y, y: x };
    case 2:
      return { x: -x, y: -y };
    case 3:
      return { x: y, y: -x };
    default:
      return { x, y };
  }
}
export function doorway(site: OrientedPoint, offset = 31): Point {
  const delta = orient({ x: 0, y: offset }, site.facing ?? 0);
  return { x: site.x + delta.x, y: site.y + delta.y };
}
