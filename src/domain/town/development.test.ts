import { expect, it } from 'vitest';
import { changeTown, startTown } from './town';
import { development } from './development';
import { capacity, shop } from './economy';
import { kinds, plans, type Town } from './catalog';
import { distance, linkDistance } from './land';
import { roadError, roadLine } from './roads';
import { planRoads } from './roadPlan';

const at = { x: 300, y: 456 };
it('暂停时房屋也能迎新居民，重建、转向不重复加人，满员保留原人口', () => {
  const build = { type: 'build', kind: 'inn', at } as const;
  const inn = changeTown(startTown(0), build, 0);
  expect(inn.simulation).toMatchObject({ residents: 5, food: 8, wood: 4, shift: 0 });
  const cleared = changeTown(inn, { type: 'remove', plot: 0 }, 0);
  const again = changeTown(cleared, build, 0);
  expect(again.simulation.residents).toBe(5);
  const rotated = changeTown(again, { type: 'rotate', plot: 0 }, 0);
  expect(rotated.simulation.residents).toBe(5);
  const full = startTown(0);
  full.simulation.residents = 23;
  expect(changeTown(full, build, 0).simulation.residents).toBe(24);
});
function next(town: Town, plot?: number) {
  const cmd = development(town, plot)?.command;
  if (cmd?.type !== 'settle') throw new Error('应当选出可达地块');
  return cmd;
}

it('账号自治为旧坐标建筑、树冠和新补路留足间距，手动贴边仍然可用', () => {
  const town = changeTown(startTown(0), { type: 'build', kind: 'farm', at: { x: 720, y: 462 } }, 0);
  town.roads = roadLine({ x: 732, y: 504 }, { x: 1068, y: 504 });
  town.scenery = [{ kind: 'oak', x: 828, y: 432 }];
  town.simulation.policy = 'grow';
  const tight = next(town);
  expect(tight.at).toEqual({ x: 768, y: 468 });
  expect(changeTown(town, { type: 'build', kind: 'bakery', at: tight.at }, 0).sites).toHaveLength(
    2,
  );
  const street = development(town, -1, true)?.command;
  expect(street).toMatchObject({ type: 'settle', at: { x: 888, y: 468 }, added: [] });
  // Block the newly reachable frontage so the planner still has to extend the road west.
  town.scenery.push({ kind: 'oak', x: 900, y: 432 });
  const command = development(town, -1, true)?.command;
  if (command?.type !== 'settle') throw new Error('缺少施工方案');
  expect(command.at).toEqual({ x: 648, y: 468 });
  const result = changeTown(town, command, capacity(town));
  expect(result.sites[0]).toEqual(town.sites[0]);
  expect(result.scenery).toEqual(town.scenery);
  expect(result.roads.slice(0, town.roads.length)).toEqual(town.roads);
  expect(command.added.length).toBeGreaterThan(0);
  for (const p of command.added) {
    for (const site of result.sites) {
      if (site)
        expect(Math.abs(p.x - site.x) >= 37 || p.y - site.y <= -36 || p.y - site.y >= 28).toBe(
          true,
        );
    }
  }
  expect(planRoads(result, result.roads).unreachable).toEqual([]);
});

it.each(kinds)('手建 %s 后优先就近补齐搭档，保留原朝向和金币', (kind) => {
  const built = changeTown(startTown(0), { type: 'build', kind, at, facing: 1 }, 0);
  const town = changeTown(built, { type: 'policy', policy: 'grow' }, 0);
  const cmd = next(town);
  expect(cmd.kind).toBe(plans[kind].partner);
  expect(distance(cmd.at, at)).toBeLessThanOrEqual(linkDistance);
  const result = changeTown(town, cmd, capacity(town));
  expect(result.sites[0]).toEqual(built.sites[0]);
  expect(result.coins).toBe(built.coins);
  expect(shop(result, result.sites[0]!).links).toBe(1);
  expect(planRoads(result, result.roads)).toMatchObject({ added: [], unreachable: [] });
});

it('沿手绘路开店并避开围栏和景观，搬迁后按新位置重算', () => {
  const roads = [
    { x: 204, y: 504 },
    { x: 396, y: 504 },
  ];
  const streets = changeTown(startTown(0), { type: 'roads', roads }, 0);
  expect(next(streets).at).toEqual({ x: 192, y: 468 });
  const cafe = changeTown(streets, { type: 'build', kind: 'cafe', at }, 0);
  const fence = changeTown(
    cafe,
    { type: 'fences', fences: [{ x: 192, y: 456, axis: 'x', style: 'wood' }] },
    0,
  );
  expect(next(fence).at).toEqual({ x: 384, y: 468 });
  const tree = changeTown(
    fence,
    { type: 'landscape', index: null, item: { x: 396, y: 456, kind: 'pine' } },
    0,
  );
  const moved = changeTown(tree, { type: 'move', plot: 0, to: { x: 900, y: 336 } }, 0);
  const cmd = next(tree);
  expect(cmd.at).not.toEqual({ x: 384, y: 468 });
  expect(cmd.at).not.toEqual({ x: 192, y: 468 });
  expect(roadError(tree, [...roads, ...cmd.added])).toBeNull();
  expect(distance(next(moved).at, moved.sites[0]!)).toBeLessThanOrEqual(linkDistance);
  const empty = changeTown(moved, { type: 'remove', plot: 0 }, 0);
  expect(next(empty).kind).toBe('farm');
});

it('委托指定铺位优先升级解锁，随后在该店附近扩建', () => {
  const farm = changeTown(startTown(0), { type: 'build', kind: 'farm', at }, 0);
  const cafe = changeTown(farm, { type: 'build', kind: 'cafe', at: { x: 900, y: 600 } }, 0);
  const town = changeTown(cafe, { type: 'policy', policy: 'grow' }, 0);
  const cmd = development(town, 1)!.command!;
  expect(cmd).toEqual({ type: 'modernize', plot: 1 });
  const expanded = changeTown(town, cmd, capacity(town));
  expect(next(expanded).kind).toBe('bakery');
  const order = next(expanded, 1);
  expect(order.kind).toBe('market');
  expect(distance(order.at, expanded.sites[1]!)).toBeLessThanOrEqual(linkDistance);
});
