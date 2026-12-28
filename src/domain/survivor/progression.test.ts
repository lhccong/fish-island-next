import { expect, it } from 'vitest';
import {
  start,
  step,
  choose,
  canPlay,
  stageCount,
  seaFor,
  wave,
  waveDuration,
  perkIds,
  level,
  power,
  threshold,
  growthIds,
  maxHp,
  reroll,
} from './index';
const fixed = () => 0.4;
it('五片海域共 50 关，首领逐关增强且只在第十波出现', () => {
  expect(stageCount).toBe(50);
  let previous = 0;
  const areas = new Set();
  for (let stage = 1; stage <= stageCount; stage++) {
    areas.add(seaFor(stage));
    expect(canPlay(stage, stage - 1)).toBe(true);
    expect(canPlay(stage + 1, stage - 1)).toBe(false);
    const r = start('spark', 'campaign', stage);
    r.tick = waveDuration * 9 - 1;
    step(r, null, fixed);
    expect(r.enemies).toHaveLength(0);
    step(r, null, fixed);
    const boss = r.enemies.find((e) => e.kind === 'boss')!;
    expect(boss.max).toBeGreaterThan(previous);
    previous = boss.max;
    r.enemies = [{ ...boss, hp: 1, x: r.x + 60, y: r.y }];
    r.cooldown = 0;
    step(r, null, fixed);
    expect(r.phase).toBe('won');
  }
  expect(areas.size).toBe(5);
  expect(canPlay(51, 50)).toBe(false);
});
it('无尽首领不会超时或重复生成，过第 50 波后仍继续原构筑', () => {
  const r = start('spark', 'endless');
  r.equipped = ['split'];
  for (let cycle = 1; cycle <= 6; cycle++) {
    r.tick = r.roundStart + waveDuration * 9;
    step(r, null, fixed);
    r.tick += waveDuration * 2;
    step(r, null, fixed);
    const bosses = r.enemies.filter((e) => e.kind === 'boss');
    expect(bosses).toHaveLength(1);
    expect(wave(r)).toBe(cycle * 10);
    if (cycle === 6) r.xp = threshold(r) - 1;
    r.enemies = [{ ...bosses[0]!, hp: 1, x: r.x + 60, y: r.y }];
    r.cooldown = 0;
    step(r, null, fixed);
    expect(wave(r)).toBe(cycle * 10 + 1);
    expect(r.enemies).toHaveLength(0);
    expect(r.equipped).toEqual(['split']);
    expect(r.phase).toBe(cycle === 6 ? 'draft' : 'running');
  }
});
it('普通强化池耗尽后仍能连续升级，三种奖励都能叠加', () => {
  const r = start('mint', 'endless');
  r.equipped = perkIds.slice(0, -2);
  const before = power(r),
    hp = maxHp(r);
  for (const id of [...growthIds, ...growthIds]) {
    r.xp = threshold(r);
    step(r, null, fixed);
    expect(r.choices).toEqual(growthIds);
    reroll(r, fixed);
    expect(r.rerolls).toBe(2);
    choose(r, id);
  }
  expect(r.growth).toEqual({ sharpen: 2, vitality: 2, replenish: 2 });
  expect(level(r)).toBe(perkIds.length + 5);
  expect(maxHp(r)).toBe(hp + 50);
  expect(power(r)).toBe(before + 30);
});
