import { it, expect } from 'vitest';
import { roadLine, roadSnap, startTown, changeTown, dock, roadError } from './index';
const from = { x: 684, y: 480 },
  to = { x: 876, y: 480 };
const roads = roadLine(from, to);
it('拖动采样补齐连续路格，允许连接码头', () => {
  expect(roadSnap({ x: 688, y: 482 })).toEqual(from);
  expect(roads).toHaveLength(9);
  expect(roadLine(to, from)).toEqual(roads.slice().reverse());
  expect(roadError(startTown(0), roadLine(from, dock))).toBeNull();
});
it('建造、搬迁与拆除不改路，建筑、景观与路面互斥', () => {
  const town = changeTown(startTown(0), { type: 'roads', roads }, 1);
  const build = { type: 'build', at: from, kind: 'farm' } as const;
  expect(() => changeTown(town, build, 2)).toThrow();
  expect(() =>
    changeTown(town, { type: 'landscape', index: null, item: { ...from, kind: 'lake' } }, 2),
  ).toThrow();
  const built = changeTown(town, { ...build, at: { x: 684, y: 444 } }, 2);
  expect(() => changeTown(built, { type: 'move', plot: 0, to }, 3)).toThrow();
  const moved = changeTown(built, { type: 'move', plot: 0, to: { x: 732, y: 540 } }, 3);
  const gone = changeTown(moved, { type: 'remove', plot: 0 }, 4);
  expect(gone.roads).toEqual(roads);
  expect(changeTown(gone, { type: 'roads', roads: [] }, 5).roads).toEqual([]);
});
it('拒绝重复、越界、非法格和建筑景观冲突', () => {
  const town = changeTown(startTown(0), { type: 'build', at: from, kind: 'inn' }, 0);
  const lake = changeTown(
    town,
    { type: 'landscape', index: null, item: { ...to, kind: 'lake' } },
    1,
  );
  for (const path of [[from], [to], [{ x: 12, y: 0 }], [{ x: 777, y: 480 }], [dock, dock]]) {
    expect(() => changeTown(lake, { type: 'roads', roads: path }, 2)).toThrow();
  }
});
