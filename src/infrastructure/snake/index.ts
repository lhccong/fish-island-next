import { adjacent, newGame, score, size, type Game, type SnakeStorage } from '@/domain/snake';

const key = 'fish-island:snake:v1';
const cell = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < size * size;

function valid(game: Game) {
  const { body, apple, best, phase } = game;
  if (
    !Array.isArray(body) ||
    body.length < newGame().body.length ||
    body.length > size * size ||
    new Set(body).size !== body.length ||
    !body.every((id, i) => cell(id) && (!i || adjacent(body[i - 1]!, id)))
  )
    return false;
  if (
    !Number.isSafeInteger(best) ||
    best < score(game) ||
    best % 10 ||
    best > (size * size - newGame().body.length) * 10
  )
    return false;
  if (phase === 'won') return apple === null && body.length === size * size;
  return ['paused', 'wall', 'self'].includes(phase) && cell(apple) && !body.includes(apple);
}

export function createSnakeStorage(
  storage: () => Pick<Storage, 'getItem' | 'setItem'>,
): SnakeStorage {
  return {
    load() {
      const raw = storage().getItem(key);
      if (raw === null) return null;
      const game = JSON.parse(raw) as Game;
      if (!valid(game)) throw new Error('贪吃蛇存档无效');
      return game;
    },
    save(game) {
      storage().setItem(
        key,
        JSON.stringify(game.phase === 'running' ? { ...game, phase: 'paused' } : game),
      );
    },
  };
}
