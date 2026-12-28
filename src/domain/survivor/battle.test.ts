import { describe, expect, it } from 'vitest';
import {
  choose,
  heroIds,
  maxHp,
  power,
  reroll,
  start,
  step,
  waveDuration,
  width,
  type Enemy,
} from './index';

const fixed = () => 0.25;
const target = (x: number, hp = 10): Enemy => ({ kind: 'jelly', x, y: 210, hp, max: hp, slow: 0 });
describe('摸鱼幸存者', () => {
  it('暂停不推进，手动移动接管自动走位且不能越界', () => {
    const r = start('mint');
    r.phase = 'paused';
    step(r, { x: 1, y: 0 }, fixed);
    expect(r.tick).toBe(0);
    r.phase = 'running';
    r.x = width - 15;
    step(r, { x: 1, y: 0 }, fixed);
    expect(r.x).toBe(width - 14);
    expect(r.y).toBe(210);
  });
  it('电弧与击杀爆炸联动，每个敌人仅结算一次', () => {
    const r = start('spark');
    r.tick = 1;
    r.equipped = ['blast'];
    r.enemies = [target(280), target(345), target(410)];
    const effects = step(r, null, fixed);
    expect(effects.filter((e) => e.kind === 'bolt')).toHaveLength(2);
    expect(r.kills).toBe(3);
    expect(r.xp).toBe(3);
    expect(r.enemies).toEqual([]);
  });
  it('升级冻结战斗，重抽排除原卡，次数耗尽后保留选择', () => {
    const r = start('coral');
    r.tick = 1;
    r.xp = 5;
    r.enemies = [target(280)];
    step(r, null, fixed);
    expect(r.phase).toBe('draft');
    const original = r.choices;
    step(r, null, fixed);
    expect(r.tick).toBe(2);
    reroll(r, fixed);
    expect(new Set([...original, ...r.choices]).size).toBe(6);
    reroll(r, fixed);
    const final = r.choices;
    reroll(r, fixed);
    expect(r.choices).toBe(final);
    choose(r, final[0]!);
    choose(r, final[1]!);
    expect(r.equipped).toEqual([final[0]]);
    expect(r.phase).toBe('running');
  });
  it('诅咒改变上限，复活仅触发一次', () => {
    const r = start('spark');
    r.phase = 'draft';
    r.choices = ['debt', 'heal', 'haste'];
    choose(r, 'debt');
    expect(power(r)).toBe(32);
    expect(r.hp).toBe(50);
    r.equipped.push('rescue');
    for (let i = 0; i < 2; i++) {
      r.tick = 1;
      r.hp = 1;
      r.invulnerable = 0;
      r.enemies = [target(242, 90)];
      step(r, null, fixed);
      expect(r.hp).toBe(i ? 0 : maxHp(r));
    }
    expect(r.phase).toBe('lost');
  });
  it('第十波生成一个首领，击杀后胜利优先于升级', () => {
    const r = start('mint');
    r.tick = 9 * waveDuration;
    step(r, null, fixed);
    const boss = r.enemies.find((e) => e.kind === 'boss')!;
    expect(boss.hp).toBeGreaterThan(0);
    r.enemies = [{ ...boss, hp: 1, x: r.x + 65, y: r.y }];
    r.xp = 5;
    r.cooldown = 0;
    step(r, null, fixed);
    expect(r.phase).toBe('won');
  });
  it.each(heroIds)('%s 可完整跑到结算', (hero) => {
    let seed = 16;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const r = start(hero);
    for (let n = 0; n < 7500; n++) {
      if (r.phase === 'draft') choose(r, r.choices[0]!);
      if (r.phase !== 'running') break;
      step(r, null, rand);
    }
    expect(['won', 'lost']).toContain(r.phase);
    expect(r.equipped.length).toBeGreaterThan(2);
  });
});
