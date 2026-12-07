import {
  boardOf,
  chooseMove,
  newLocalRound,
  playTurn,
  turnSide,
  undoTurns,
  winnerOf,
  type LocalRound,
  type LocalSettings,
  type Move,
  type StoragePort,
} from '@/domain/xiangqi';

export function createLocalSession(storage: StoragePort) {
  let state: { round: LocalRound | null; error: string } = { round: null, error: '' };
  try {
    state.round = storage.read();
  } catch {
    state.error = '无法读取本机棋局，可以重新开局。';
  }
  const listeners = new Set<() => void>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  function schedule() {
    clearTimeout(timer);
    const round = state.round;
    if (round?.mode !== 'computer' || turnSide(round) === round.side || winnerOf(round)) return;
    timer = setTimeout(() => {
      const move = chooseMove(boardOf(round), turnSide(round), round.variant);
      if (move && round === state.round) save(playTurn(round, move));
    }, 180);
  }
  function save(round: LocalRound) {
    const next = { round, error: '' };
    try {
      storage.write(round);
    } catch {
      next.error = '无法保存本机棋局，当前对局仍可继续。';
    }
    state = next;
    schedule();
    listeners.forEach((listener) => listener());
  }
  schedule();
  return {
    snapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    start: (settings: LocalSettings) => save(newLocalRound(settings)),
    move(move: Move) {
      const { round } = state;
      if (!round || (round.mode === 'computer' && turnSide(round) !== round.side)) return;
      const next = playTurn(round, move);
      if (next !== round) save(next);
    },
    undo() {
      if (!state.round) return;
      const next = undoTurns(state.round);
      if (next !== state.round) save(next);
    },
    dispose: () => clearTimeout(timer),
  };
}

export type LocalSession = ReturnType<typeof createLocalSession>;
