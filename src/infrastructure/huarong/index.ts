import {
  applyMove,
  escaped,
  legalMoves,
  levels,
  newGame,
  type GameStorage,
  type Move,
  type Round,
} from '@/domain/huarong';

const key = 'fish-island:huarong:v1';

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('无效的华容道存档');
  return value as Record<string, unknown>;
}

function replay(initial: Round, data: unknown): Round {
  const { best, moves } = record(data);
  if (
    !Array.isArray(moves) ||
    (best !== null && (typeof best !== 'number' || !Number.isSafeInteger(best) || best <= 0))
  )
    throw new Error('无效的华容道记录');
  let board = initial.board;
  const history: Move[] = [];
  for (const raw of moves) {
    const { piece, direction } = record(raw);
    const move = legalMoves(board).find((m) => m.piece === piece && m.direction === direction);
    if (!move) throw new Error('无效的华容道走法');
    history.push(move);
    board = applyMove(board, move);
  }
  if (escaped(board) && (best === null || best > history.length))
    throw new Error('无效的华容道成绩');
  return { board, best, moves: history };
}

export function createHuarongStorage(
  getStorage: () => Pick<Storage, 'getItem' | 'setItem'>,
): GameStorage {
  return {
    load() {
      const raw = getStorage().getItem(key);
      if (raw === null) return null;
      const { level, rounds } = record(JSON.parse(raw));
      const selected = levels.find((item) => item.id === level);
      if (!selected) throw new Error('未知的华容道关卡');
      const game = newGame();
      game.level = selected.id;
      for (const { id } of levels) game.rounds[id] = replay(game.rounds[id], record(rounds)[id]);
      return game;
    },
    save({ level, rounds }) {
      const saved = levels.map(({ id }) => {
        const { moves, best } = rounds[id];
        return [id, { moves, best }];
      });
      getStorage().setItem(key, JSON.stringify({ level, rounds: Object.fromEntries(saved) }));
    },
  };
}
