import {
  moveRound,
  roundStatus,
  startRound,
  type Direction,
  type Merge2048Storage,
  type SavedGame,
  type StorageNotice,
} from '@/domain/merge-2048';

interface GameSnapshot extends SavedGame {
  notice: StorageNotice;
  spawned?: number;
  merged: readonly number[];
}

export function create2048Session(storage: Merge2048Storage, random = Math.random) {
  const { saved, bestScore, notice } = storage.load();
  let snapshot: GameSnapshot = {
    round: saved?.round ?? startRound(random),
    bestScore: Math.max(bestScore, saved?.bestScore ?? 0),
    notice,
    merged: [],
  };
  const listeners = new Set<() => void>();

  const commit = (game: Pick<GameSnapshot, 'round' | 'spawned' | 'merged'>) => {
    const next = { round: game.round, bestScore: Math.max(game.round.score, snapshot.bestScore) };
    snapshot = { ...game, ...next, notice: storage.save(next) };
    listeners.forEach((listener) => listener());
  };

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    move(direction: Direction) {
      const result = moveRound(snapshot.round, direction, random);
      if (result) commit(result);
    },
    restart() {
      commit({ round: startRound(random), merged: [] });
    },
    continuePlaying() {
      if (roundStatus(snapshot.round) === 'goal') {
        commit({ round: { ...snapshot.round, goalAcknowledged: true }, merged: [] });
      }
    },
  };
}

export type Merge2048Session = ReturnType<typeof create2048Session>;
