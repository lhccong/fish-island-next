import { neighbors, limit, trace, type Bubble, type Color, type Field } from './geometry';

export const colors: Color[] = ['rose', 'gold', 'mint', 'blue', 'violet'];
const layouts = [
  ['1122330011', '122333001', '3300112233', '330000233', '....00....'],
  ['3311220011', '311220011', '2200331122', '22.331.22', '11..33..11', '1...3...1'],
  ['4433110022', '433110022', '1100224433', '1122.4433', '33.44.2200', '3..44..00'],
  ['2233441100', '213341100', '1122003344', '11.00.334', '44.1133.22', '44.113.22', '...22..22.'],
  [
    '0011223344',
    '011223344',
    '3344001122',
    '334001122',
    '1100224433',
    '11.22.443',
    '22.33.4000',
    '2..33..00',
  ],
];
export const levelCount = layouts.length;
export const missLimit = 5;
export type Game = Field & {
  level: number;
  score: number;
  best: number;
  shots: number;
  misses: number;
  current: Color;
  next: Color;
};
export type StoragePort = { load(): Game | null; save(game: Game): void };

export function start(level = 1, best = 0): Game {
  const balls = layouts[level - 1]!.flatMap((line, row) =>
    Array.from(line).flatMap((digit, col) =>
      digit === '.' ? [] : [{ id: row * 10 + col, color: colors[Number(digit)]! }],
    ),
  );
  return {
    balls,
    shifted: false,
    current: ['rose', 'blue', 'violet', 'mint', 'blue'][level - 1] as Color,
    next: 'gold',
    level,
    best,
    shots: 0,
    misses: 0,
    score: 0,
  };
}

export function status({ balls }: Field) {
  if (!balls.length) return 'cleared';
  return balls.some((b) => b.id >= limit) ? 'lost' : 'playing';
}

function connected(field: Field, seeds: Bubble[], color?: Color) {
  const byId = new Map(field.balls.map((ball) => [ball.id, ball]));
  const queue = [...seeds];
  const seen = new Set(queue.map((b) => b.id));
  for (const ball of queue) {
    for (const id of neighbors(ball.id, field.shifted)) {
      const other = byId.get(id);
      if (other && !seen.has(id) && (!color || other.color === color)) {
        queue.push(other);
        seen.add(id);
      }
    }
  }
  return seen;
}

export function anchored(field: Field) {
  return connected(
    field,
    field.balls.filter((b) => b.id < 10),
  );
}

export function swap(game: Game) {
  return status(game) === 'playing' && game.current !== game.next
    ? { ...game, current: game.next, next: game.current }
    : game;
}

export function shoot(game: Game, degrees: number, random: () => number) {
  if (status(game) !== 'playing') return null;
  const aim = trace(game, degrees);
  if (!aim) return null;
  const shot = { id: aim.id, color: game.current };
  let balls = [...game.balls, shot];
  let { shifted, misses } = game;
  const cluster = connected({ balls, shifted }, [shot], shot.color);
  let popped: Bubble[] = [];
  let fallen: Bubble[] = [];
  if (cluster.size >= 3) {
    popped = balls.filter((b) => cluster.has(b.id));
    balls = balls.filter((b) => !cluster.has(b.id));
    const fixed = anchored({ balls, shifted });
    fallen = balls.filter((b) => !fixed.has(b.id));
    balls = balls.filter((b) => fixed.has(b.id));
  } else {
    misses++;
  }
  const remaining = [...new Set(balls.map((b) => b.color))];
  const draw = () => remaining[Math.floor(random() * remaining.length)] ?? game.next;
  if (misses === missLimit && status({ balls, shifted }) === 'playing') {
    shifted = !shifted;
    balls = [
      ...Array.from({ length: shifted ? 9 : 10 }, (_, id) => ({ id, color: draw() })),
      ...balls.map((b) => ({ ...b, id: b.id + 10 })),
    ];
  }
  const score = game.score + popped.length * 10 + fallen.length * 20;
  const result: Game = {
    ...game,
    shifted,
    balls,
    misses: misses % missLimit,
    score,
    best: Math.max(game.best, score),
    shots: game.shots + 1,
    current: remaining.includes(game.next) ? game.next : draw(),
    next: draw(),
  };
  return { game: result, path: aim.path, popped, fallen };
}
