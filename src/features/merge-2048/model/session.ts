import {
  moveRound,
  roundStatus,
  startRound,
  type Direction,
  type Merge2048Storage,
  type Round,
  type SavedGame,
  type StorageNotice,
  type TurnMotion,
} from '@/domain/merge-2048';

interface GameSnapshot extends SavedGame {
  notice: StorageNotice;
  motion: TurnMotion | null;
}

export function create2048Session(
  storage: Merge2048Storage,
  random = Math.random,
  onMove?: (direction: Direction, round: Round) => void,
) {
  const { saved, bestScore, notice } = storage.load();
  let snapshot: GameSnapshot = {
    round: saved?.round ?? startRound(random),
    bestScore: Math.max(bestScore, saved?.bestScore ?? 0),
    notice,
    motion: null,
  };
  const listeners = new Set<() => void>();

  const commit = (round: Round, motion: TurnMotion | null = null) => {
    const next = { round, bestScore: Math.max(round.score, snapshot.bestScore) };
    snapshot = { ...next, motion, notice: storage.save(next) };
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
      if (result) {
        onMove?.(direction, result.round);
        commit(result.round, result.motion);
      }
    },
    restart() {
      commit(startRound(random));
    },
    continuePlaying() {
      if (roundStatus(snapshot.round) === 'goal') {
        commit({ ...snapshot.round, goalAcknowledged: true });
      }
    },
  };
}

export type Merge2048Session = ReturnType<typeof create2048Session>;
