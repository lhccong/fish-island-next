import {
  fps,
  heroes,
  maxHp,
  type Effect,
  type Run,
  type Point,
  type Enemy,
  type UniquePerk,
} from './model';
import { required, type countSchools } from './schools';

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const point = (p: Point) => ({ x: p.x, y: p.y });

export function attack(
  r: Run,
  paths: ReturnType<typeof countSchools>,
  damage: number,
  effects: Effect[],
  hit: (e: Enemy, amount: number) => void,
  heal: (amount: number) => void,
  random: () => number,
) {
  const has = (id: UniquePerk) => r.equipped.includes(id);
  if (has('strike') && r.tick % (3 * fps) === 0) {
    let strongest: Enemy | undefined;
    for (const e of r.enemies) if (e.hp > (strongest?.hp ?? 0)) strongest = e;
    if (strongest) {
      effects.push({ x: strongest.x, y: 0, end: point(strongest), kind: 'bolt' });
      hit(strongest, damage * 6);
    }
  }
  if (r.cooldown) return;
  const reach = has('scope') ? Infinity : 195;
  if (!r.enemies.some((e) => e.hp > 0 && distance(e, r) < reach)) return;
  const arcs =
    (r.hero === 'spark' ? 1 : 0) +
    (has('bounce') ? 2 : 0) +
    Number(has('fork')) +
    Number(paths.雷霆 >= required);
  const beams =
    1 +
    Number(has('split')) +
    Number(has('twin') && random() < 0.45) +
    (has('storm') && (r.tick - 1) % (4 * fps) < fps ? 2 : 0);
  for (let i = 0; i < beams; i++) {
    const struck = new Set<Enemy>();
    let from: Point = r;
    for (let j = 0; j <= arcs; j++) {
      let target: Enemy | undefined;
      let range = j ? (has('wire') ? Infinity : 190) : reach;
      for (const e of r.enemies) {
        if (e.hp <= 0 || struck.has(e)) continue;
        const d = distance(from, e);
        if (d < range) {
          target = e;
          range = d;
        }
      }
      if (!target) break;
      struck.add(target);
      effects.push({ ...point(from), end: point(target), kind: j || arcs ? 'bolt' : 'beam' });
      let amount = damage;
      if (j && has('wire')) amount *= 2;
      if (!j && has('snipe') && range > 120) amount *= 1.8;
      if (has('hunt') && target.kind === 'boss') amount *= 2;
      if (has('first') && target.hp === target.max) amount *= 2;
      if (has('close') && distance(r, target) < 85) amount *= 2;
      if (has('luck') && random() < 0.35) amount *= 3;
      if (has('dice')) amount *= random() < 0.5 ? 0.5 : 3;
      if (has('jackpot') && random() < 0.1) amount *= 8;
      if (paths.赌运 >= required && random() < 0.25) amount *= 2;
      hit(target, amount);
      if (!j && has('splash')) {
        effects.push({ ...point(target), kind: 'burst', radius: 65 });
        for (const e of r.enemies) if (e !== target && distance(e, target) <= 65) hit(e, damage);
      }
      from = target;
    }
  }
  const speed =
    1 +
    (has('haste') ? 0.35 : 0) +
    (has('frenzy') && r.hp < maxHp(r) / 2 ? 0.8 : 0) +
    (paths.连射 >= required ? 0.4 : 0);
  r.cooldown = Math.round(heroes[r.hero].interval / speed);
  if (has('leech')) heal(2);
}
