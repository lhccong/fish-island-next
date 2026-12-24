import { expect, it } from 'vitest';
import { changeTown, startTown } from './town';
import { accrued, rate } from './economy';
import { floodedRoad, todayEvent, townDay, validChronicle } from './events';
import { stories, projects } from './stories';
import type { Town } from './catalog';
const dayMs = 86400000;
const farm = changeTown(startTown(0), { type: 'build', kind: 'farm', at: { x: 680, y: 480 } }, 0);
function resolve(town: Town, day: number, choice: string, id = todayEvent(town, day)!) {
  return changeTown(town, { type: 'resolveEvent', day, id, choice }, day * dayMs);
}
function pool(town: Town) {
  return new Set(Array.from({ length: 50 }, (_, n) => todayEvent(town, n + 25)));
}
it('北京时间换日，未建造、伪造分支、过期、重复和余额不足都不会发奖或扣费', () => {
  expect(townDay(57600000 - 1)).toBe(0);
  expect(townDay(57600000)).toBe(1);
  expect(todayEvent(startTown(0), 1)).toBeNull();
  expect(todayEvent(farm, 0)).toBe('coder');
  expect(() => resolve(farm, 0, 'open', 'launch')).toThrow();
  expect(() => resolve(farm, 0, 'invent')).toThrow();
  expect(() => resolve({ ...farm, coins: 99 }, 0, 'invest')).toThrow();
  expect(() =>
    changeTown(farm, { type: 'resolveEvent', id: 'coder', day: 0, choice: 'lab' }, dayMs),
  ).toThrow();
  const first = resolve(farm, 0, 'invest');
  expect(first.ledger[0]?.amount).toBe(-100);
  expect(todayEvent(first, 0)).toBeNull();
  expect(() => resolve(first, 0, 'lab', 'coder')).toThrow();
  expect(farm.story.history).toHaveLength(0);
});
it('连续支持创业才有公司，开业前按原产速累计，出售只结算一次', () => {
  const rich = { ...farm, coins: 3000 };
  const start = resolve(rich, 0, 'invest');
  expect(todayEvent(start, 6)).not.toBe('demo');
  expect(todayEvent(start, 7)).toBe('demo');
  expect(resolve(start, 7, 'local').story.projects).toEqual(['ordering']);
  const prototype = resolve(start, 7, 'fund');
  expect(todayEvent(prototype, 20)).not.toBe('launch');
  expect(todayEvent(prototype, 56)).toBe('launch');
  const collected = changeTown(prototype, { type: 'collect' }, 55 * dayMs + dayMs - 60000);
  const company = resolve(collected, 56, 'open');
  expect(company.pending).toBe(rate(farm));
  expect(accrued(company, 56 * dayMs + 60000)).toBe(2 * rate(farm) + 8);
  expect(pool(company)).toContain('companyOrder');
  const sale = resolve(collected, 56, 'sell');
  expect(sale.coins - collected.coins).toBe(3600);
  expect(pool(sale)).not.toContain('companyOrder');
  expect(rate(sale)).toBe(rate(farm));
});
it.each([
  ['lab', 5, 'tide', 'keep', 'institute'],
  ['admin', 3, 'league', 'club', 'club'],
  ['coffee', 10, 'letter', 'import', 'beans'],
] as const)('程序员的 %s 路线和长期项目', (key, day, id, choice, project) => {
  const hired = resolve(farm, 1, key);
  const empty = changeTown(hired, { type: 'remove', plot: 0 }, dayMs);
  expect(todayEvent(empty, day)).toBeNull();
  expect(todayEvent(empty, day + 1)).toBe(id);
  const result = resolve(empty, day + 1, choice);
  expect(result.story.projects).toEqual([project]);
  expect(rate(result)).toBe(2 + projects[project].gain);
});
it('道路、树木、员工和行业改变候选，积水只在当天影响通行', () => {
  const t = resolve(farm, 0, 'admin');
  const basic = { ...t, story: { ...t.story, queue: [] } };
  expect(pool(basic)).toEqual(new Set(['stray', 'merchant', 'boat']));
  const roads = [
    { x: 684, y: 528 },
    { x: 708, y: 528 },
    { x: 732, y: 528 },
  ];
  const town: Town = {
    ...basic,
    roads,
    scenery: [{ kind: 'oak', x: 420, y: 470 }],
    levels: [2, 1, 0, 0],
    sites: ['farm', 'bakery', 'inn', 'market', 'cafe', 'mill'].map((kind, i) => ({
      ...farm.sites[0]!,
      kind: kind as NonNullable<Town['sites'][number]>['kind'],
      worker: i < 2 ? i : null,
    })),
  };
  const events = pool(town);
  for (const id of [
    'map',
    'storm',
    'offer',
    'milk',
    'lumber',
    'viral',
    'partners',
    'settle',
    'recipe',
  ])
    expect(events).toContain(id);
  const day = Array.from({ length: 50 }, (_, i) => i + 25).find(
    (n) => todayEvent(town, n) === 'storm',
  )!;
  const wet = resolve(town, day, 'detour');
  expect(floodedRoad(wet.story, day)).toEqual(roads[1]);
  expect(floodedRoad(wet.story, day + 1)).toBeNull();
  expect(wet.roads).toEqual(roads);
});
it('每条事件都有付得起的选择，回信有效，半年经营后项目保留且历史有界', () => {
  for (const event of Object.values(stories)) {
    expect(event.choices.some((c) => c.amount >= 0)).toBe(true);
    for (const c of event.choices) if (c.next) expect(stories[c.next]?.category).toBe('回信');
  }
  let t = resolve(farm, 0, 'lab');
  t = resolve(t, 5, 'keep');
  for (let i = 6; i < 186; i++) {
    const id = todayEvent(t, i);
    if (id) t = resolve(t, i, stories[id]!.choices.find((c) => c.amount >= 0)!.key);
    expect(validChronicle(t.story)).toBe(true);
  }
  expect(t.story.projects).toContain('institute');
  expect(t.story.history).toHaveLength(30);
  expect(validChronicle({ ...t.story, projects: ['club', 'club'] })).toBe(false);
  expect(validChronicle({ ...t.story, queue: [{ day: 5, id: 'prototype' }] })).toBe(false);
});
