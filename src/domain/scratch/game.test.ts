import { expect, it } from 'vitest';
import { odds } from './tickets';
import { changeLabel } from './game';

it('保留头奖分母，并从完整整数权重计算中奖率和返奖率', () => {
  const table = odds({
    price: 10,
    size: 720000,
    prizes: [
      { amount: 0, weight: 459825 },
      { amount: 10, weight: 171000 },
      { amount: 18, weight: 36800 },
      { amount: 28, weight: 24700 },
      { amount: 38, weight: 12000 },
      { amount: 50, weight: 8874 },
      { amount: 88, weight: 5626 },
      { amount: 188, weight: 1174 },
      { amount: 500, weight: 1 },
    ],
  });
  expect(table.hit).toBe('36.14%');
  expect(table.payout).toBe('65%');
  expect(table.chance(1)).toBe('1 / 720,000');
  expect(table.chance(171000)).toBe('23.75%');
});
it('区分部分返还、回本和免费票的净变化', () => {
  const ticket = { id: 1, kind: 'gold' as const, cost: 200, day: '2026-12-22', reward: 80 };
  expect(changeLabel(ticket)).toBe('净亏 120 分');
  expect(changeLabel({ ...ticket, reward: 200 })).toBe('回本');
  expect(changeLabel({ ...ticket, kind: 'sea', cost: 0, reward: 10 })).toBe('净赚 10 分');
});
