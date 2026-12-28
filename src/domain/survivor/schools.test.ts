import { expect, it } from 'vitest';
import {
  start,
  choose,
  step,
  schoolNames,
  schoolOf,
  schools,
  perkIds,
  reroll,
  waveDuration,
  type Enemy,
  type Run,
} from './index';
import { draft } from './model';
import { additions } from './schools';

function setup(equipped: Run['equipped'], tick = 1) {
  const r = start('mint', 'endless');
  r.equipped = equipped;
  r.tick = tick;
  return r;
}
const enemy = (x: number, hp = 500): Enemy => ({ x, y: 210, hp, max: hp, kind: 'jelly', slow: 0 });
function play(r: Run, enemies: Enemy[], roll = 0.1) {
  r.enemies = enemies;
  return step(r, { x: 0, y: 0 }, () => roll);
}

it('六个流派各八张，新增三十张且不重复，刷新优先延续已有流派', () => {
  expect(Object.keys(additions)).toHaveLength(30);
  expect(perkIds).toHaveLength(48);
  expect(schoolNames).toHaveLength(6);
  const ids = schoolNames.flatMap((s) => schools[s].ids);
  expect(ids.sort()).toEqual([...perkIds].sort());
  for (const school of schoolNames) {
    const schoolIds = schools[school].ids;
    expect(schoolIds).toHaveLength(8);
    expect(schoolIds.filter((id) => Object.hasOwn(additions, id))).toHaveLength(5);
    const r = setup([schoolIds[0]]);
    draft(r, () => 0);
    const orig = r.choices;
    reroll(r, () => 0);
    expect(new Set([...orig, ...r.choices]).size).toBe(6);
    for (const choices of [orig, r.choices]) {
      const paths = choices.map((c) => schoolOf[c as keyof typeof schoolOf]);
      expect(paths[0]).toBe(school);
      expect(new Set(paths).size).toBe(3);
    }
  }
});
it('雷霆多一跳，超导可跨场弹射，满血和首领倍率叠加', () => {
  const r = setup(['fork', 'first', 'wire', 'hunt']);
  const targets = [enemy(290), enemy(30), enemy(460)];
  targets[0]!.kind = 'boss';
  play(r, targets);
  expect(targets.map((e) => e.hp)).toEqual([444, 444, 444]);
  const strike = setup(['strike'], 89);
  strike.cooldown = 5;
  play(strike, [enemy(310, 250), enemy(450)]);
  expect(strike.enemies.map((e) => e.hp)).toEqual([250, 416]);
});
it('近战、溅射、处决与余烬连锁，按死亡顺序结算一次', () => {
  const r = setup(['close', 'splash', 'cinder', 'finish']);
  const a = enemy(285, 30);
  const b = enemy(330, 30);
  const c = enemy(425, 14);
  play(r, [a, b, c]);
  expect(r.kills).toBe(3);
  expect(r.xp).toBe(3);
  const mine = setup(['mine'], 119);
  mine.cooldown = 2;
  play(mine, [enemy(290), enemy(440)]);
  expect(mine.enemies.map((e) => e.hp)).toEqual([430, 500]);
});
it('寒霜强化减速，碎冰增伤与首领增伤叠加，冰甲受击减速全场', () => {
  const r = setup(['ring', 'glacier', 'shatter']);
  const boss = enemy(380);
  boss.kind = 'boss';
  play(r, [boss]);
  expect(boss.x).toBeCloseTo(380 - (2.45 + 0.195) * 0.25);
  expect(boss.hp).toBe(469);
  expect(boss.slow).toBe(60);
  const snow = setup(['blizzard'], 119);
  play(snow, [enemy(460)]);
  expect(snow.enemies[0]?.slow).toBe(60);
  const armor = setup(['armor']);
  play(armor, [enemy(245), enemy(450)]);
  expect(armor.enemies[0]!.x).toBeGreaterThan(340);
  expect(armor.enemies[1]!.slow).toBe(60);
});
it('续航按秒回血、波初回复、受击减伤和无敌，虹吸每轮齐射只触发一次', () => {
  const r = setup(['emergency', 'fort', 'phase', 'tide', 'leech', 'split'], 29);
  r.hp = 30;
  play(r, []);
  expect(r.hp).toBe(41);
  r.tick = waveDuration;
  play(r, [enemy(340)]);
  expect(r.hp).toBe(73);
  r.hp = 150;
  r.tick = 41;
  r.cooldown = 10;
  play(r, [enemy(245)]);
  expect(r.hp).toBe(145);
  expect(r.invulnerable).toBe(45);
  r.tick = 10 * waveDuration;
  play(r, []);
  expect(r.hp).toBe(145);
});
it('连射叠加风暴、双发、远距增伤和低血射速', () => {
  const r = setup(['frenzy', 'scope', 'storm', 'twin', 'snipe']);
  r.hp = 20;
  play(r, [enemy(460)]);
  expect(r.cooldown).toBe(4);
  expect(r.enemies[0]?.hp).toBe(400);
});
it('赌运可刷新，头奖和命运骰子叠加，闪避不扣血，经验按击杀结算', () => {
  const r = setup(['dice', 'jackpot', 'study', 'evade']);
  r.phase = 'draft';
  r.choices = ['redraw', 'heal', 'heart'];
  choose(r, 'redraw');
  expect(r.rerolls).toBe(4);
  play(r, [enemy(245, 100)], 0.05);
  expect(r.hp).toBe(150);
  expect(r.invulnerable).toBe(22);
  expect(r.xp).toBe(2);
  r.cooldown = 0;
  play(r, [enemy(300)], 0.75);
  expect(r.enemies[0]?.hp).toBe(458);
});
