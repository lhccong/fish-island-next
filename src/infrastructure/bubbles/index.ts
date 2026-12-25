import {
  anchored,
  colors,
  levelCount,
  missLimit,
  validCell,
  type Game,
  type StoragePort,
} from '@/domain/bubbles';

const key = 'fish-island:bubbles:v1';

function valid(data: unknown): data is Game {
  if (!data || typeof data !== 'object') return false;
  const game = data as Game;
  const { balls, shifted, score, best, level, misses, shots, current, next } = game;
  return (
    typeof shifted === 'boolean' &&
    [level, score, best, misses, shots].every((n) => Number.isSafeInteger(n) && n >= 0) &&
    level > 0 &&
    level <= levelCount &&
    score <= best &&
    misses <= shots &&
    misses < missLimit &&
    Array.isArray(balls) &&
    balls.length <= 120 &&
    balls.every((ball) => ball && validCell(ball.id, shifted) && colors.includes(ball.color)) &&
    anchored(game).size === balls.length &&
    [current, next].every(
      (color) => colors.includes(color) && (!balls.length || balls.some((b) => b.color === color)),
    )
  );
}

export function createBubbleStorage(
  getStorage: () => Pick<Storage, 'getItem' | 'setItem'>,
): StoragePort {
  return {
    load() {
      const raw = getStorage().getItem(key);
      if (raw === null) return null;
      const data: unknown = JSON.parse(raw);
      if (!valid(data)) throw new Error('泡泡龙进度无效');
      return data;
    },
    save(game) {
      getStorage().setItem(key, JSON.stringify(game));
    },
  };
}
