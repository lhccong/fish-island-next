import { expect, it } from 'vitest';
import {
  basketLimit,
  castStatus,
  drawFish,
  firstPull,
  fishStats,
  maxTicks,
  pull,
  species,
  validFishing,
} from './fishing';
import { changeTown, startTown } from './town';

const cast = { type: 'cast' } as const;
const win = { type: 'reel', inputs: '11111111010101100000101001010101010' } as const;
it('十种鱼分别按本种体重分档，最重的鱼仍能通过交替收放钓起', () => {
  expect(new Set(species.map((s) => s.name)).size).toBe(10);
  species.forEach(({ min, max }, kind) => {
    const roll = (weight: number) => {
      const values = [(kind + 0.5) / species.length, weight];
      return drawFish(() => values.shift()!);
    };
    const light = roll(0),
      heavy = roll(0.9999999);
    expect(light).toEqual({ kind, grams: min });
    expect(heavy).toEqual({ kind, grams: max });
    const small = fishStats(light),
      big = fishStats(heavy);
    expect(small.rarity).toBe('普通');
    expect(big.rarity).toBe('传说');
    expect(big.price).toBeGreaterThan(small.price);
    expect(big.low).toBeGreaterThan(small.low);
    expect(big.high).toBeLessThan(small.high);
    expect(big.target).toBeGreaterThan(small.target);
    let state = firstPull;
    while (!state.result) state = pull(state, heavy, state.tension < 53);
    expect(state.result).toBe('caught');
    if (kind === 9)
      expect(state.inputs).toBe(
        '1111111101010110000010100101010101010000100101010011010010000101010010101100010',
      );
  });
  expect(
    [31, 50, 80, 97].map(
      (percent) => fishStats({ kind: 0, grams: 60 + Math.ceil(percent * 1.8) }).rarity,
    ),
  ).toEqual(['普通', '优良', '稀有', '传说']);
});

it('断钩、松线、拖延都不会发鱼，拒绝重抛和伪造输入', () => {
  const game = changeTown(startTown(0), cast, 1, () => 0);
  expect(() => changeTown(game, cast, 1)).toThrow();
  for (const inputs of ['', '11a', '11', win.inputs + '1', '0'.repeat(maxTicks + 1)]) {
    expect(() => changeTown(game, { type: 'reel', inputs }, 5000)).toThrow();
  }
  for (const type of ['broken', 'escaped', 'timeout']) {
    let state = firstPull;
    while (!state.result)
      state = pull(
        state,
        game.fishing.hooked!,
        type === 'broken' || (type === 'timeout' && state.tension < 14),
      );
    expect(state.result).toBe(type === 'broken' ? 'broken' : 'escaped');
    if (type === 'timeout') expect(state.inputs).toHaveLength(maxTicks);
    const done = changeTown(game, { type: 'reel', inputs: state.inputs }, 20000);
    expect(done.fishing).toEqual({ ...startTown(0).fishing, casts: 1, lastCastAt: 1 });
    expect(() => changeTown(done, cast, 1800000)).toThrow();
    expect(changeTown(done, cast, 1800001).fishing.casts).toBe(2);
    expect(done.coins).toBe(game.coins);
  }
});

it('出售指定鱼只入账一次，保留图鉴，鱼篓有上限', () => {
  let game = startTown(0);
  for (let i = 0; i < basketLimit; i++) {
    game = changeTown(
      changeTown(game, cast, i * 86400000, () => 0),
      win,
      i * 86400000 + 4000,
    );
  }
  const next = basketLimit * 86400000;
  expect(() => changeTown(game, cast, next)).toThrow();
  expect(validFishing(game.fishing)).toBe(true);
  const sell = { type: 'sellFish', id: 2 } as const;
  const sold = changeTown(game, sell, next);
  expect(sold.ledger[0]).toMatchObject({ amount: 6, label: '出售沙丁鱼' });
  expect(sold.coins).toBe(326);
  expect(sold.fishing.basket).toHaveLength(basketLimit - 1);
  expect(sold.fishing.records[0]).toEqual({ best: 60, count: basketLimit });
  expect(() => changeTown(sold, sell, next)).toThrow();
  expect(game.fishing.basket).toHaveLength(basketLimit);
  expect(changeTown(sold, cast, next).fishing.hooked).not.toBeNull();
  expect(sold.salePoints).toBeUndefined();
});

it('每天最多十竿，北京时间跨天重置余量但保留半小时冷却', () => {
  const midnight = Date.UTC(2026, 11, 24, 16);
  let game = startTown(midnight - 36000000);
  for (let i = 0; i < 10; i++) {
    const now = midnight - 36000000 + i * 1800000;
    game = changeTown(
      changeTown(game, cast, now, () => 0),
      win,
      now + 4000,
    );
  }
  expect(castStatus(game.fishing, midnight - 1)).toEqual({ remaining: 0, wait: 1 });
  expect(() => changeTown(game, cast, midnight - 1)).toThrow();
  expect(changeTown(game, cast, midnight).fishing.casts).toBe(1);
  const late = { ...game.fishing, lastCastAt: midnight - 60000 };
  expect(castStatus(late, midnight)).toEqual({ remaining: 10, wait: 1740000 });
  expect(() => changeTown({ ...game, fishing: late }, cast, midnight)).toThrow();
});

it('积分按相对重量四档封顶 20', () => {
  expect(
    [100, 299, 300, 474, 475, 574, 575, 600].map((grams) => fishStats({ kind: 1, grams }).points),
  ).toEqual([2, 2, 5, 5, 10, 10, 20, 20]);
});
