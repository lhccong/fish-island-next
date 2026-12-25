import { isPlayableBoard, moveLimit, type GameStorage, type Game } from '@/domain/match-three';

const key = 'fish-island:match-three:v1';
const natural = (n: unknown): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;

function decode(value: unknown): Game {
  if (value && typeof value === 'object') {
    const { board, level, score, best, moves } = value as Partial<Game>;
    if (
      isPlayableBoard(board) &&
      natural(level) &&
      level > 0 &&
      level < Number.MAX_SAFE_INTEGER &&
      natural(score) &&
      natural(best) &&
      best >= score &&
      natural(moves) &&
      moves <= moveLimit &&
      score % 10 === 0 &&
      (moves === moveLimit ? score === 0 : score >= (moveLimit - moves) * 30)
    ) {
      return { board, level, score, best, moves };
    }
  }
  throw new Error('无效的消消乐存档');
}
export function createMatchStorage(
  getStorage: () => Pick<Storage, 'getItem' | 'setItem'>,
): GameStorage {
  return {
    load() {
      const raw = getStorage().getItem(key);
      return raw === null ? null : decode(JSON.parse(raw));
    },
    save(game) {
      getStorage().setItem(key, JSON.stringify(game));
    },
  };
}
