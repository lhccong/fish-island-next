import {
  draft,
  fps,
  height,
  maxHp,
  roundWave,
  power,
  threshold,
  waveDuration,
  width,
  type Point,
  type UniquePerk,
  type Run,
  type Enemy,
  type Effect,
} from './model';
import { attack, point, distance } from './attacks';
import { countSchools, required } from './schools';
import { difficulty, wavesPerRound } from './progression';

const clamp = (n: number, limit: number) => Math.max(14, Math.min(limit - 14, n));

function move(p: Point, dx: number, dy: number, speed: number) {
  const scale = speed / (Math.hypot(dx, dy) || 1);
  p.x = clamp(p.x + dx * scale, width);
  p.y = clamp(p.y + dy * scale, height);
}
function spawn(r: Run, random: () => number, boss = false) {
  const w = roundWave(r);
  const { sea, scale, bossHp } = difficulty(r);
  const roll = random();
  const kind = boss
    ? 'boss'
    : w >= 3 && roll < sea.crabs
      ? 'crab'
      : w >= 2 && roll > 1 - sea.sharks
        ? 'shark'
        : 'jelly';
  const hp = boss
    ? bossHp
    : Math.round(
        scale * (12 + w * 7 + w * w * 2.15) * (kind === 'crab' ? 2 : kind === 'shark' ? 0.65 : 1),
      );
  const side = Math.floor(random() * 4);
  const x = side === 0 ? 14 : side === 1 ? width - 14 : clamp(random() * width, width);
  const y = side === 2 ? 14 : side === 3 ? height - 14 : clamp(random() * height, height);
  r.enemies.push({ kind, x: boss ? width / 2 : x, y: boss ? 28 : y, hp, max: hp, slow: 0 });
}
function steer(r: Run, input: Point | null) {
  let dx = width / 2 - r.x,
    dy = height / 2 - r.y;
  if (input) {
    dx = input.x;
    dy = input.y;
  } else {
    dx *= 0.004;
    dy *= 0.004;
    for (const e of r.enemies) {
      const d = distance(r, e) || 1;
      const pressure = (Math.max(0, 125 - d) / 40 / d) * (e.kind === 'boss' ? 2 : 1);
      dx += (r.x - e.x) * pressure;
      dy += (r.y - e.y) * pressure;
    }
    // Keep a tangential current so the pilot can turn away from walls.
    const t = r.tick / 55;
    dx += Math.cos(t) * 0.62;
    dy += Math.sin(t) * 0.62;
  }
  move(r, dx, dy, (input ? 4 : 2.35) * (r.equipped.includes('speed') ? 1.35 : 1));
}

// Only the session owns this mutable simulation. Visual effects last for a single output frame.
export function step(r: Run, input: Point | null, random: () => number): Effect[] {
  const effects: Effect[] = [];
  if (r.phase !== 'running') return effects;
  const has = (id: UniquePerk) => r.equipped.includes(id);
  const w = roundWave(r);
  const { speed: extraSpeed, damage: extraDamage } = difficulty(r);
  const elapsed = r.tick - r.roundStart;
  const time = elapsed % waveDuration;
  if (!r.tick) for (let i = 0; i < 5; i++) spawn(r, random);
  if (elapsed === (wavesPerRound - 1) * waveDuration) spawn(r, random, true);
  if (r.enemies.length < 90 && time % Math.max(9, 30 - w * 2) === 0) {
    spawn(r, random);
    if (random() < 0.65) spawn(r, random);
  }
  r.tick++;
  steer(r, input);
  if (r.invulnerable > 0) r.invulnerable--;
  if (r.cooldown > 0) r.cooldown--;
  const damage = power(r);
  const paths = countSchools(r.equipped);
  const frost = paths.寒霜 >= required;
  const freeze = () => {
    for (const e of r.enemies) e.slow = 2 * fps;
  };
  function heal(amount: number) {
    if (!amount || r.hp >= maxHp(r)) return;
    r.hp = Math.min(maxHp(r), r.hp + amount);
    effects.push({ ...point(r), kind: 'heal', amount });
  }
  function hit(e: Enemy, amount: number) {
    if (e.hp <= 0 || !amount) return;
    if (has('shatter') && e.slow) amount *= 1.7;
    if (has('glacier') && e.kind === 'boss') amount *= 1.3;
    amount = Math.round(amount);
    if (has('finish') && e.kind !== 'boss' && e.hp - amount < e.max * 0.2)
      amount = Math.max(amount, e.hp);
    e.hp -= amount;
    if (has('ice') || frost) e.slow = 2 * fps;
    effects.push({ ...point(e), kind: 'hit', amount });
  }
  function pulse(multiplier: number, radius: number) {
    effects.push({ ...point(r), kind: 'pulse', radius });
    for (const e of r.enemies)
      if (distance(e, r) < radius) {
        hit(e, damage * multiplier);
        if (e.kind !== 'boss') move(e, e.x - r.x, e.y - r.y, 42);
      }
  }
  if (has('tide') && elapsed === (w - 1) * waveDuration) heal(30);
  if (r.tick % fps === 0)
    heal(
      r.growth.replenish +
        (r.hero === 'mint' ? 2 : 0) +
        (has('heal') ? 2 : 0) +
        (has('emergency') && r.hp < maxHp(r) / 2 ? 5 : 0) +
        (paths.续航 >= required ? 4 : 0),
    );
  for (const e of r.enemies) {
    if (e.slow) e.slow--;
    if ((has('ring') && distance(e, r) < 100) || (has('glacier') && e.kind === 'boss'))
      e.slow = Math.max(e.slow, 1);
  }
  if (r.tick % (4 * fps) === 0) {
    if (has('blizzard')) freeze();
    if (has('mine')) pulse(5, 105);
  }
  if (has('pulse') && r.tick % (3 * fps) === 0) pulse(3, 125);
  if (has('nova') && r.tick % (10 * fps) === 0) pulse(5, 650);
  for (const e of r.enemies) {
    if (e.hp <= 0) continue;
    const boss = e.kind === 'boss';
    const speed = boss ? 2.45 : e.kind === 'crab' ? 0.85 : e.kind === 'shark' ? 2.2 : 1.22;
    move(
      e,
      r.x - e.x,
      r.y - e.y,
      (speed + w * 0.195 + extraSpeed) * (e.slow > 0 ? (frost ? 0.25 : 0.45) : 1),
    );

    if (!r.invulnerable && distance(r, e) < (boss ? 38 : 20)) {
      if (has('evade') && random() < 0.35) {
        r.invulnerable = 22;
        continue;
      }
      const amount = Math.round(
        ((boss ? 30 : 9 + w) + extraDamage) *
          (has('shell') ? 0.7 : 1) *
          (has('spikes') ? 1.2 : 1) *
          (has('fort') && r.hp > maxHp(r) / 2 ? 0.5 : 1),
      );
      r.hp -= amount;
      r.invulnerable = has('phase') ? 45 : 22;
      if (has('armor')) {
        freeze();
        pulse(0, 110);
      }
      effects.push({ ...point(r), kind: 'hurt', amount });
      move(e, e.x - r.x, e.y - r.y, boss ? 45 : 70);
      if (has('spikes') && (r.hp > 0 || (has('rescue') && !r.revived))) pulse(6, 650);
      if (r.hp <= 0 && has('rescue') && !r.revived) {
        r.revived = true;
        r.hp = maxHp(r);
        pulse(0, 160);
      }
      if (r.hp <= 0) {
        r.phase = 'lost';
        r.hp = 0;
        r.enemies = r.enemies.filter((enemy) => enemy.hp > 0);
        return effects;
      }
    }
  }
  attack(r, paths, damage, effects, hit, heal, random);
  // Drain the death queue once per enemy, including any chained explosions.
  const dead = r.enemies.filter((e) => e.hp <= 0);
  for (const e of dead) {
    r.kills++;
    r.xp += has('study') && random() < 0.5 ? 2 : 1;
    if (has('drain') && r.kills % 3 === 0) heal(5);
    const blast =
      Number(r.hero === 'coral') + Number(has('blast')) + Number(paths.爆破 >= required);
    const radius = paths.爆破 >= required ? 110 : blast ? 85 : has('cinder') ? 55 : 16;
    effects.push({ ...point(e), kind: 'burst', radius });
    if (blast || has('cinder'))
      for (const other of r.enemies) {
        if (other.hp > 0 && distance(e, other) <= radius) {
          hit(other, damage * (blast + Number(has('cinder') && distance(e, other) <= 55)));
          if (other.hp <= 0) dead.push(other);
        }
      }
    if (e.kind === 'boss') {
      if (r.mode === 'campaign') r.phase = 'won';
      else {
        r.round++;
        r.roundStart = r.tick;
      }
    }
  }
  if (dead.length) r.enemies = r.enemies.filter((e) => e.hp > 0);
  if (r.phase === 'running' && r.xp >= threshold(r)) {
    r.xp -= threshold(r);
    draft(r, random);
  }
  return effects;
}
