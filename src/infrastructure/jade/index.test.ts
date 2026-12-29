import { expect, it } from 'vitest';
import { appraise, createFace, makeStone, play, start } from '@/domain/jade';
import { createJadeStorage } from './index';

it('往返保存磨痕，拒绝损坏的记录', () => {
  let raw: string | null = null;
  const storage = createJadeStorage(() => ({
    getItem: () => raw,
    setItem: (_, value) => {
      raw = value;
    },
  }));
  expect(storage.read()).toBeNull();
  const game = play(play(start(55), { type: 'buy' }), {
    type: 'grind',
    from: { x: 45, y: 80 },
    to: { x: 160, y: 80 },
  });
  storage.write(game);
  expect(storage.read()).toEqual(game);
  const valid = JSON.parse(raw!);
  for (const change of [
    { stage: 'sold' },
    { cash: -1 },
    { radius: 0 },
    { passed: 4 },
    { index: 5 },
    { mask: 'broken' },
    { deals: [{}] },
  ]) {
    raw = JSON.stringify({ ...valid, ...change });
    expect(() => storage.read()).toThrow();
  }
  raw = '{';
  expect(() => storage.read()).toThrow();
});
it('保留旧档本金、原石和成交，映射已开窗和完全露出的进度', () => {
  const deal = { seed: 3, index: 0, price: 5000, income: 8000, early: true, full: 12000 };
  for (const stage of ['market', 'owned', 'offer', 'open']) {
    const old = { stage, index: 2, seed: 88, angle: 0, cut: 0.48, cash: 40200, deals: [deal] };
    const storage = createJadeStorage(() => ({
      getItem: (key) => (key.endsWith('v1') ? JSON.stringify(old) : null),
      setItem: () => {},
    }));
    const game = storage.read()!;
    expect(game).toMatchObject({
      cash: 40200,
      index: 2,
      deals: [deal],
      stage: stage === 'market' ? 'market' : 'owned',
    });
    const report = appraise(createFace(makeStone(game.seed, game.index)), game.mask, game.passed);
    expect(report.done).toBe(stage === 'open');
    if (stage === 'offer') expect(report.percent).toBeGreaterThan(0);
  }
});
