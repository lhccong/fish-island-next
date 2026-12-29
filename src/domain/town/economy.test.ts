import { expect, it } from 'vitest';
import { nextSlot, validPermits } from './permits';
import { startTown, changeTown, buildingGain } from './town';
import {
  budget,
  rate,
  accrued,
  shop,
  buildCost,
  expansionFee,
  capacity,
  vaultCost,
  harborCost,
  improveCost,
  petCost,
} from './economy';
import { kinds, maxBuildingLevel, maxLevel, maxVault, trainingCost, type Command } from './catalog';

const minute = 60000;
const hour = 60 * minute;
const farm = { type: 'build', kind: 'farm', at: { x: 680, y: 480 } } as const;
const bakery = { type: 'build', kind: 'bakery', at: { x: 780, y: 480 } } as const;
const cafe = { type: 'build', kind: 'cafe', at: { x: 880, y: 480 } } as const;
const pair = changeTown(changeTown(startTown(0), farm, 0), bakery, 0);

it('开镇能建两家联动店，累计净额才能扩第三家，拆建保留铺位且无套利', () => {
  expect(pair.coins).toBe(80);
  expect(budget(pair)).toMatchObject({ gross: 37, maintenance: 14, wages: 2, pet: 2, net: 23 });
  expect(buildCost(pair, 'cafe')).toBe(520);
  expect(() => changeTown({ ...pair, coins: 1e8 }, cafe, 0)).toThrow();
  const ready = changeTown(pair, { type: 'collect' }, 7 * minute);
  const permit = changeTown(ready, { type: 'improve', plot: 0 }, 7 * minute);
  expect(permit.slots).toBe(3);
  const early = changeTown(permit, { type: 'collect' }, 26 * minute);
  expect(() => changeTown(early, cafe, 26 * minute)).toThrow();
  const rich = changeTown(permit, { type: 'collect' }, 27 * minute);
  const next = changeTown(rich, cafe, 27 * minute);
  expect(next.coins).toBe(1);
  expect(expansionFee(next)).toBe(1760);
  const empty = changeTown(next, { type: 'remove', plot: 2 }, 27 * minute);
  expect(empty.coins).toBe(61);
  expect(buildCost(empty, 'cafe')).toBe(120);
  const more = changeTown(empty, { type: 'collect' }, 30 * minute);
  expect(changeTown(more, cafe, 30 * minute).coins).toBe(more.coins - 120);
});
it('按升级前后净额分段，计满后改名不重开，扩容不补发，收取后重开', () => {
  const rich = { ...pair, coins: 100000 };
  const raised = changeTown(rich, { type: 'improve', plot: 0 }, hour);
  expect(rate(raised)).toBe(25);
  const capped = changeTown(raised, { type: 'rename', name: '小港' }, 10 * hour);
  expect(accrued(capped, 11 * hour)).toBe(23 * 60 + 25 * 300);
  const expanded = changeTown(capped, { type: 'vault' }, 12 * hour);
  expect(capacity(expanded)).toBe(8 * hour);
  expect(accrued(expanded, 12 * hour)).toBe(capped.pending);
  const collected = changeTown(expanded, { type: 'collect' }, 20 * hour);
  expect(collected.coins).toBe(100000 - 220 - 2400 + capped.pending + 25 * 120);
  expect(collected.elapsed).toBe(0);
  expect(accrued(collected, 30 * hour)).toBe(25 * 480);
  expect(() => changeTown(collected, { type: 'collect' }, 20 * hour)).toThrow();
});
it('每种投资单独扣费，金币不足拒绝，流水只保留十笔，码头按产业增收', () => {
  let t = { ...pair, coins: 1e6 };
  const items: [Command, number][] = [
    [{ type: 'harbor' }, harborCost(0)],
    [{ type: 'vault' }, vaultCost(0)],
    [{ type: 'trainPet' }, petCost(1)],
    [{ type: 'train', worker: 0 }, trainingCost(1)],
    [{ type: 'hire', worker: 2 }, 360],
    [{ type: 'upgrade', plot: 1, branch: 'solo' }, 900],
    ...Array.from({ length: 6 }, (_, i): [Command, number] => [
      { type: 'improve', plot: 0 },
      improveCost(i + 1),
    ]),
  ];
  for (const [cmd, cost] of items) {
    expect(() => changeTown({ ...t, coins: cost - 1 }, cmd, 0)).toThrow();
    const next = changeTown(t, cmd, 0);
    expect(next.coins).toBe(t.coins - cost);
    expect(next.ledger[0]?.amount).toBe(-cost);
    t = next;
  }
  expect(t.ledger).toHaveLength(10);
  expect(t.sites[0]?.level).toBe(7);
  expect(budget(t).harbor).toBe(3);
  const next = changeTown(t, cafe, 0);
  expect(budget(next).harbor).toBe(6);
  expect(rate(next) - rate(t)).toBe(buildingGain(t, cafe.at, 'cafe'));
  expect(shop(t, t.sites[0]!).net).toBe(27);
});
it('同侧隔一格路排三家配套店，第三家在联动边界上，移出后双向收益同步减少', () => {
  const base = { ...startTown(0), coins: 10000, slots: 4, permits: { bakery: 3 } };
  const first = changeTown(base, { ...farm, at: { x: 672, y: 468 } }, 0);
  const one = changeTown(first, { ...bakery, at: { x: 744, y: 468 } }, 0);
  const two = changeTown(one, { ...bakery, at: { x: 816, y: 468 } }, 0);
  const at = { x: 888, y: 468 };
  const three = changeTown(two, { ...bakery, at }, 0);
  expect(shop(three, three.sites[0]!).links).toBe(3);
  expect(rate(three)).toBe(47);
  expect(rate(three) - rate(two)).toBe(buildingGain(two, at, 'bakery'));
  const moved = changeTown(three, { type: 'move', plot: 3, to: { ...at, y: 492 } }, minute);
  expect(shop(moved, moved.sites[0]!).links).toBe(2);
  expect(rate(moved)).toBe(43);
  expect(moved.pending).toBe(rate(three));
});

it('联动最多三家，封顶拒绝扣款，空城三种宠物分工都能恢复经营', () => {
  const full = {
    ...pair,
    coins: 1e9,
    petLevel: maxLevel,
    vault: maxVault,
    levels: [maxLevel, 1, 0, 0],
    sites: [{ ...pair.sites[0]!, level: maxBuildingLevel }, ...Array(5).fill(pair.sites[1])],
  };
  expect(shop(full, full.sites[0]!).links).toBe(3);
  expect(capacity(full)).toBe(24 * hour);
  for (const cmd of [
    { type: 'improve', plot: 0 },
    { type: 'train', worker: 0 },
    { type: 'trainPet' },
    { type: 'vault' },
  ] as const)
    expect(() => changeTown(full, cmd, 0)).toThrow();
  for (const pet of ['roam', 'greet', 'help'] as const) {
    const t = { ...startTown(0), coins: 0, pet };
    expect(accrued(t, 2 * hour)).toBeGreaterThanOrEqual(80);
  }
});

it('满额不能刷同类，达标后永久解锁，拆除不掉额度，不能靠反复升级一座解锁全镇', () => {
  const one = changeTown({ ...startTown(0), coins: 1e6 }, farm, 0);
  const copy = { ...farm, at: bakery.at };
  expect(() => changeTown(one, copy, 0)).toThrow();
  const two = changeTown(changeTown(one, { type: 'improve', plot: 0 }, 0), copy, 0);
  expect(two.slots).toBe(3);
  expect(() => changeTown(two, { ...farm, at: cafe.at }, 0)).toThrow();
  const high = changeTown(two, { type: 'improve', plot: 0 }, 0);
  const triple = changeTown(high, { ...farm, at: cafe.at }, 0);
  expect(triple.slots).toBe(3);
  expect(() => changeTown(triple, { ...cafe, at: { x: 800, y: 600 } }, 0)).toThrow();
  const other = changeTown(triple, { type: 'improve', plot: 1 }, 0);
  const four = changeTown(other, { type: 'improve', plot: 1 }, 0);
  expect(four.slots).toBe(4);
  const gone = changeTown(four, { type: 'remove', plot: 0 }, 0);
  expect(gone.slots).toBe(4);
  expect(gone.permits.farm).toBe(3);
  expect(changeTown(gone, farm, 0).slots).toBe(4);
});

it('每十二小时收取并优先解锁铺位，连续经营三十天保持增长且收支相符', () => {
  let t = changeTown(
    changeTown(startTown(0), { ...farm, at: { x: 320, y: 300 } }, 0),
    { ...bakery, at: { x: 415, y: 300 } },
    0,
  );
  let earned = 0,
    spent = 240;
  const counts: number[] = [];
  for (let visit = 1; visit <= 60; visit++) {
    const now = visit * 12 * hour;
    const net = rate(t);
    t = changeTown(t, { type: 'collect' }, now);
    earned += net * 360;
    for (;;) {
      const { used, candidate } = nextSlot(t);
      if (used < t.slots) {
        const kind = kinds[used % kinds.length]!;
        const cost = buildCost(t, kind);
        if (t.coins < cost) break;
        const at = { x: 320 + (used % 8) * 95, y: 300 + Math.floor(used / 8) * 100 };
        t = changeTown(t, { type: 'build', kind, at }, now);
        spent += cost;
      } else {
        const cost = improveCost(t.sites[candidate]!.level);
        if (t.coins < cost) break;
        t = changeTown(t, { type: 'improve', plot: candidate }, now);
        spent += cost;
      }
    }
    expect(t.coins).toBe(320 + earned - spent);
    expect(validPermits(t)).toBe(true);
    expect(rate(t)).toBeGreaterThanOrEqual(net);
    if ([2, 14, 60].includes(visit)) counts.push(t.sites.length);
  }
  expect(counts).toEqual([5, 11, 21]);
});
