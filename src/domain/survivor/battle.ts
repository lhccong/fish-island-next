import {
  draft,
  fps,
  heroes,
  height,
  maxHp,
  perkIds,
  power,
  threshold,
  wave,
  waveDuration,
  width,
  type Point,
  type Perk,
  type Run,
  type Enemy,
  type Effect,
} from './model';

const clamp = (n: number, limit: number) => Math.max(14, Math.min(limit - 14, n));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
function move(p: Point, dx: number, dy: number, speed: number) {
  const scale = speed / (Math.hypot(dx, dy) || 1);
  p.x = clamp(p.x + dx * scale, width);
  p.y = clamp(p.y + dy * scale, height);
}
function spawn(r: Run, random: () => number, boss = false) {
  const w = wave(r);
  const roll = random();
  const kind = boss
    ? 'boss'
    : w >= 3 && roll < 0.22
      ? 'crab'
      : w >= 2 && roll > 0.7
        ? 'shark'
        : 'jelly';
  const hp = boss
    ? 4000
    : Math.round((12 + w * 7 + w * w * 2.15) * (kind === 'crab' ? 2 : kind === 'shark' ? 0.65 : 1));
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
  const has = (id: Perk) => r.equipped.includes(id);
  const w = wave(r);
  const time = r.tick % waveDuration;
  if (!r.tick) for (let i = 0; i < 5; i++) spawn(r, random);
  if (r.tick === 9 * waveDuration) spawn(r, random, true);
  if (r.enemies.length < 90 && time % Math.max(9, 30 - w * 2) === 0) {
    spawn(r, random);
    if (random() < 0.65) spawn(r, random);
  }
  r.tick++;
  steer(r, input);
  if (r.invulnerable > 0) r.invulnerable--;
  if (r.cooldown > 0) r.cooldown--;
  const damage = power(r);
  const point = (p: Point) => ({ x: p.x, y: p.y });
  function heal(amount: number) {
    if (!amount || r.hp >= maxHp(r)) return;
    r.hp = Math.min(maxHp(r), r.hp + amount);
    effects.push({ ...point(r), kind: 'heal', amount });
  }
  function hit(e: Enemy, amount: number) {
    if (e.hp <= 0) return;
    e.hp -= amount;
    if (has('ice')) e.slow = 2 * fps;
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
  if (r.tick % fps === 0) heal((r.hero === 'mint' ? 2 : 0) + (has('heal') ? 2 : 0));
  if (has('pulse') && r.tick % (3 * fps) === 0) pulse(3, 125);
  if (has('nova') && r.tick % (10 * fps) === 0) pulse(5, 650);
  for (const e of r.enemies) {
    if (e.hp <= 0) continue;
    const boss = e.kind === 'boss';
    const speed = boss ? 2.45 : e.kind === 'crab' ? 0.85 : e.kind === 'shark' ? 2.2 : 1.22;
    move(e, r.x - e.x, r.y - e.y, (speed + w * 0.195) * (e.slow > 0 ? 0.45 : 1));
    if (e.slow > 0) e.slow--;
    if (!r.invulnerable && distance(r, e) < (boss ? 38 : 20)) {
      const amount = Math.round(
        (boss ? 30 : 9 + w) * (has('shell') ? 0.7 : 1) * (has('spikes') ? 1.2 : 1),
      );
      r.hp -= amount;
      r.invulnerable = 22;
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
  if (!r.cooldown && r.enemies.some((e) => distance(e, r) < 195)) {
    const arcs = (r.hero === 'spark' ? 1 : 0) + (has('bounce') ? 2 : 0);
    for (let i = 0; i < (has('split') ? 2 : 1); i++) {
      const struck = new Set<Enemy>();
      let from: Point = r;
      for (let j = 0; j <= arcs; j++) {
        let target: Enemy | undefined;
        let range = j ? 190 : 195;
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
        hit(target, damage * (has('luck') && random() < 0.35 ? 3 : 1));
        from = target;
      }
    }
    r.cooldown = Math.round(heroes[r.hero].interval / (has('haste') ? 1.35 : 1));
  }
  // Drain the death queue once per enemy, including any chained explosions.
  const dead = r.enemies.filter((e) => e.hp <= 0);
  for (const e of dead) {
    r.kills++;
    r.xp++;
    if (has('drain') && r.kills % 3 === 0) heal(5);
    const blast = (r.hero === 'coral' ? 1 : 0) + (has('blast') ? 1 : 0);
    effects.push({ ...point(e), kind: 'burst', radius: blast ? 85 : 16 });
    if (blast)
      for (const other of r.enemies) {
        if (other.hp > 0 && distance(e, other) <= 85) {
          hit(other, damage * blast);
          if (other.hp <= 0) dead.push(other);
        }
      }
    if (e.kind === 'boss') r.phase = 'won';
  }
  if (dead.length) r.enemies = r.enemies.filter((e) => e.hp > 0);
  if (r.phase === 'running' && r.xp >= threshold(r) && r.equipped.length <= perkIds.length - 3) {
    r.xp -= threshold(r);
    draft(r, random);
  }
  return effects;
}
