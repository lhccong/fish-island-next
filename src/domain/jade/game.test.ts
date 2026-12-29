import { describe, expect, it } from 'vitest';
import {
  appraise,
  createFace,
  bankrupt,
  makeStone,
  play,
  start,
  revealed,
  width,
  type Move,
} from './index';

function sweep(y = 80): Move {
  return { type: 'grind', from: { x: 10, y }, to: { x: 230, y } };
}
describe('赌石工作台', () => {
  it('买入前和轮廓外无法磨石，现金只扣一次', () => {
    const market = start(204);
    expect(play(market, sweep())).toBe(market);
    const game = play(market, { type: 'buy' });
    expect(game.cash).toBe(market.cash - makeStone(204, 0).price);
    expect(play(game, { type: 'buy' })).toBe(game);
    expect(play(game, { type: 'refresh', seed: 52 })).toBe(game);
    expect(play(game, { type: 'select', index: 2 })).toBe(game);
    expect(play(game, { type: 'grind', from: { x: 1, y: 1 }, to: { x: 8, y: 3 } })).toBe(game);
  });
  it('单点只露出局部，快速拖动连续覆盖，重复摩擦不叠加', () => {
    const game = play(start(783650), { type: 'buy' });
    const face = createFace(makeStone(game.seed, game.index));
    const center = { x: 120, y: 80 };
    const dab = play(game, { type: 'grind', from: center, to: center });
    expect(appraise(face, dab.mask)).toMatchObject({ offer: null, done: false });
    expect(play(dab, { type: 'sell', seed: 1 })).toBe(dab);
    const line = play(dab, sweep());
    for (let x = 60; x <= 180; x++) expect(revealed(line.mask, 80 * width + x)).toBe(true);
    expect(revealed(line.mask, 40 * width + 120)).toBe(false);
    expect(revealed(line.mask, 80 * width + 4)).toBe(false);
    expect(appraise(face, line.mask).percent).toBeGreaterThan(10);
    expect(play(line, sweep())).toBe(line);
    expect(game.mask.some(Boolean)).toBe(false);
  });

  it('调节磨头影响露出面积，裂纹只对估值扣减一次', () => {
    const stone = { ...makeStone(510, 0), fracture: 0 };
    const face = createFace(stone);
    const game = play(start(510), { type: 'buy' });
    const center = { x: 120, y: 80 };
    const dab = { type: 'grind', from: center, to: center } as const;
    const small = play(game, dab, face);
    const large = play(play(game, { type: 'resize', radius: 24 }), dab, face);
    expect(appraise(face, large.mask).percent).toBeGreaterThan(appraise(face, small.mask).percent);
    const live = appraise(face, small.mask);
    const clean = appraise(createFace({ ...stone, fracture: 2 }), small.mask);
    expect(live.loss).toBeGreaterThan(0);
    expect(live.value + live.loss).toBe(clean.value);
    expect(play(small, dab, face)).toBe(small);
    expect(large.cash).toBe(game.cash);
    expect(play(game, { type: 'resize', radius: 100 })).toBe(game);
  });
  it('大磨头快速划过也逐档暂停，拒绝后不可重复接受，最后按全料结算', () => {
    let game = play(play(start(783650), { type: 'buy' }), { type: 'resize', radius: 24 });
    const face = createFace(makeStone(game.seed, game.index));
    const startCash = game.cash;
    for (const remaining of [80, 60, 40]) {
      for (const y of [80, 40, 120]) game = play(game, sweep(y), face);
      const report = appraise(face, game.mask, game.passed);
      expect(report.remaining).toBe(remaining);
      expect(report.offer).toBeGreaterThan(0);
      expect(play(game, sweep(12), face)).toBe(game);
      const early = play(game, { type: 'sell', seed: 2 }, face);
      expect(early.deals[0]!.early).toBe(true);
      expect(early.cash).toBe(startCash + report.offer!);
      expect(play(early, { type: 'sell', seed: 3 })).toBe(early);
      game = play(game, { type: 'continue' }, face);
      expect(play(game, { type: 'sell', seed: 2 }, face)).toBe(game);
    }
    for (let y = 10; y < 160; y += 20) game = play(game, sweep(y), face);
    const report = appraise(face, game.mask, game.passed);
    expect(report.done).toBe(true);
    const full = play(game, { type: 'sell', seed: 1 });
    expect(full.cash).toBe(startCash + report.full);
    expect(full.deals[0]!.early).toBe(false);
    expect(full.mask.some(Boolean)).toBe(false);
  });
  it('至少可以买黄沙皮时不能重开，持有原石时允许零余额', () => {
    const limited = { ...start(1), cash: 2800 };
    expect(play(limited, { type: 'buy' })).toBe(limited);
    expect(play(limited, { type: 'restart', seed: 2 })).toBe(limited);
    const owned = play(play(limited, { type: 'select', index: 1 }), { type: 'buy' });
    expect(owned.cash).toBe(0);
    expect(bankrupt(owned)).toBe(false);
    expect(play({ ...limited, cash: 2799 }, { type: 'restart', seed: 2 })).toEqual(start(2));
  });
  it('只保留最近五笔成交', () => {
    let game = { ...start(1), radius: 24 };
    for (let i = 2; i <= 8; i++) {
      game = play(play(play(game, { type: 'buy' }), sweep()), { type: 'sell', seed: i });
    }
    expect(game.deals.map((d) => d.seed)).toEqual([7, 6, 5, 4, 3]);
  });
});
