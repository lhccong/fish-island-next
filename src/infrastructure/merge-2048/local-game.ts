import { boardSize, type Merge2048Storage, type SavedGame } from '@/domain/merge-2048';

const gameKey = 'fish-island:2048';
const legacyScoreKey = 'bestScore';
const saveVersion = 2;
const legacyBoardSize = 4;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isTile(value: unknown): value is number {
  return (
    isCount(value) && (value === 0 || (value >= 2 && 2 ** Math.floor(Math.log2(value)) === value))
  );
}

function decode(raw: string): SavedGame | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data) || !isCount(data.bestScore) || !isRecord(data.round)) return null;
  if (data.version !== 1 && data.version !== saveVersion) return null;
  const savedBoardSize = data.version === 1 ? legacyBoardSize : boardSize;
  const { board, score, moves, goalAcknowledged } = data.round;
  if (
    !Array.isArray(board) ||
    board.length !== savedBoardSize ** 2 ||
    !board.every(isTile) ||
    !board.some((value) => value > 0) ||
    !isCount(score) ||
    !isCount(moves) ||
    typeof goalAcknowledged !== 'boolean'
  )
    return null;
  const expandedBoard =
    savedBoardSize === boardSize
      ? board
      : Array.from({ length: boardSize ** 2 }, (_, index) => {
          const row = Math.floor(index / boardSize);
          const col = index % boardSize;
          return row < savedBoardSize && col < savedBoardSize
            ? board[row * savedBoardSize + col]!
            : 0;
        });
  return {
    round: { board: expandedBoard, score, moves, goalAcknowledged },
    bestScore: Math.max(score, data.bestScore),
  };
}

export function createLocal2048Storage(
  getStorage: () => Pick<Storage, 'getItem' | 'setItem'>,
): Merge2048Storage {
  return {
    load() {
      try {
        const storage = getStorage();
        const raw = storage.getItem(gameKey);
        const legacy = Number(storage.getItem(legacyScoreKey));
        const bestScore = isCount(legacy) ? legacy : 0;
        const saved = raw === null ? null : decode(raw);
        return { saved, bestScore, notice: raw !== null && !saved ? 'invalid' : null };
      } catch {
        return { saved: null, bestScore: 0, notice: 'unavailable' };
      }
    },
    save(game) {
      try {
        getStorage().setItem(gameKey, JSON.stringify({ version: saveVersion, ...game }));
        return null;
      } catch {
        return 'unavailable';
      }
    },
  };
}
