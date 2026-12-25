export const size = 17;
export const offsets = { up: -size, right: 1, down: size, left: -1 };
export type Direction = keyof typeof offsets;
export type Game = {
  body: readonly number[];
  apple: number | null;
  best: number;
  phase: 'ready' | 'running' | 'paused' | 'wall' | 'self' | 'won';
};
export interface SnakeStorage {
  load(): Game | null;
  save(game: Game): void;
}

const center = Math.floor((size * size) / 2);
const initialBody = [
  center - 2,
  center - 3,
  center - 4,
  center - 4 + size,
  center - 4 + 2 * size,
  center - 5 + 2 * size,
  center - 6 + 2 * size,
];

export function newGame(best = 0): Game {
  return { body: initialBody, apple: center + 3, best, phase: 'ready' };
}

export function score(game: Game) {
  return (game.body.length - initialBody.length) * 10;
}

export function stepDelay(game: Game) {
  return Math.max(90, 230 - Math.floor(score(game) / 30) * 12);
}

export function heading(game: Game): Direction {
  const delta = game.body[0]! - game.body[1]!;
  if (delta === size) return 'down';
  if (delta === -size) return 'up';
  return delta === 1 ? 'right' : 'left';
}

export function adjacent(a: number, b: number) {
  return (
    Math.abs((a % size) - (b % size)) + Math.abs(Math.floor(a / size) - Math.floor(b / size)) === 1
  );
}

function placeApple(body: readonly number[], random: number) {
  const occupied = new Set(body);
  let index = Math.floor(random * (size * size - body.length));
  for (let cell = 0; cell < size * size; cell++) {
    if (!occupied.has(cell) && index-- === 0) return cell;
  }
  return null;
}

export function advance(game: Game, turn: Direction | undefined, random: number): Game {
  if (game.phase !== 'running') return game;
  const current = heading(game);
  const direction = turn && offsets[turn] !== -offsets[current] ? turn : current;
  const head = game.body[0]!;
  const next = head + offsets[direction];
  if (next < 0 || next >= size * size || !adjacent(head, next)) return { ...game, phase: 'wall' };

  // The tail vacates its cell on the same tick unless the snake grows.
  const eating = next === game.apple;
  const remaining = eating ? game.body : game.body.slice(0, -1);
  if (remaining.includes(next)) return { ...game, phase: 'self' };
  const body = [next, ...remaining];
  if (!eating) return { ...game, body };
  const apple = placeApple(body, random);
  return {
    body,
    apple,
    best: Math.max(game.best, score(game) + 10),
    phase: apple === null ? 'won' : 'running',
  };
}
