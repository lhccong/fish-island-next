import {
  createFace,
  grind,
  height,
  lotCount,
  makeStone,
  maskBytes,
  maxBrush,
  minBrush,
  offers,
  appraise,
  start,
  width,
  type Game,
  type JadeStorage,
} from '@/domain/jade';

const key = 'fish-island:jade:v2';
const oldKey = 'fish-island:jade:v1';
const natural = (n: unknown): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;

function decode(input: unknown, legacy: boolean): Game {
  if (!input || typeof input !== 'object') throw new Error('Invalid jade save');
  const { seed, index, stage, cash, deals, mask, cut, angle } = input as Record<string, unknown>;
  if (
    !natural(seed) ||
    !natural(index) ||
    index >= lotCount ||
    !natural(cash) ||
    !Array.isArray(deals) ||
    deals.length > 5 ||
    !deals.every(
      (d) =>
        d &&
        natural(d.seed) &&
        natural(d.index) &&
        d.index < lotCount &&
        natural(d.price) &&
        natural(d.income) &&
        natural(d.full) &&
        typeof d.early === 'boolean',
    )
  )
    throw new Error('Invalid jade save');
  const game: Game = { ...start(seed), index, cash, deals };
  if (stage !== 'market') game.stage = 'owned';
  if (legacy) {
    if (
      typeof cut !== 'number' ||
      Math.abs(cut) > 0.48 ||
      typeof angle !== 'number' ||
      angle < 0 ||
      angle >= 360
    )
      throw new Error('Invalid jade position');
    if (stage === 'open') game.mask.fill(255);
    else if (stage === 'offer') {
      const x = width / 2 + cut * 94,
        y = height / 2;
      const face = createFace(makeStone(seed, index));
      game.mask = grind(face, game.mask, { x: x - 19, y: y - 12 }, { x: x + 19, y: y - 12 });
      game.mask = grind(face, game.mask, { x: x - 19, y: y + 6 }, { x: x + 19, y: y + 6 });
    } else if (stage !== 'market' && stage !== 'owned') throw new Error('Invalid jade stage');
  } else {
    if (
      (stage !== 'market' && stage !== 'owned') ||
      typeof mask !== 'string' ||
      mask.length > maskBytes * 2
    )
      throw new Error('Invalid jade mask');
    if (stage === 'owned') {
      const bytes = atob(mask);
      if (bytes.length !== maskBytes) throw new Error('Invalid jade mask size');
      game.mask = Uint8Array.from(bytes, (c) => c.charCodeAt(0));
    } else if (mask !== '') throw new Error('Unexpected jade mask');
  }
  const { radius, passed } = input as Record<string, unknown>;
  if (legacy && stage === 'open') game.passed = offers.length;
  if (!legacy) {
    if (radius !== undefined) {
      if (!natural(radius) || radius < minBrush || radius > maxBrush)
        throw new Error('Invalid jade brush');
      game.radius = radius;
    }
    if (passed !== undefined) {
      if (!natural(passed) || passed > offers.length) throw new Error('Invalid jade offers');
      game.passed = passed;
    }
    if (stage === 'owned') {
      const report = appraise(createFace(makeStone(seed, index)), game.mask, offers.length);
      if (passed === undefined) game.passed = offers.filter((n) => report.remaining < n).length;
      if (game.passed > 0 && report.remaining > offers[game.passed - 1]!)
        throw new Error('Skipped jade offer');
    } else if (game.passed) throw new Error('Unexpected jade offer');
  }
  return game;
}

export function createJadeStorage(
  storage: () => Pick<Storage, 'getItem' | 'setItem'>,
): JadeStorage {
  return {
    read() {
      const data = storage();
      const current = data.getItem(key);
      const raw = current ?? data.getItem(oldKey);
      return raw === null ? null : decode(JSON.parse(raw), current === null);
    },
    write(game) {
      const mask = game.stage === 'market' ? '' : btoa(String.fromCharCode(...game.mask));
      storage().setItem(key, JSON.stringify({ ...game, mask }));
    },
  };
}
