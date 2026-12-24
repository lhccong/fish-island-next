import {
  blankRound,
  blankRounds,
  play,
  type FishSweepStorage,
  type Mode,
  type Round,
  type Save,
  type Water,
} from '@/domain/fish-sweep';

type Snapshot = { game: Save; marking: boolean; error: 'load' | 'save' | null };

export function createFishSweepSession(storage: FishSweepStorage) {
  const listeners = new Set<() => void>();
  function read(): Snapshot {
    const initial: Save = {
      selected: 'shoal',
      mode: 'classic',
      rounds: { classic: blankRounds(), noGuess: blankRounds() },
    };
    try {
      return { game: storage.load() ?? initial, marking: false, error: null };
    } catch {
      return { game: initial, marking: false, error: 'load' };
    }
  }
  let state = read();
  function publish(next: Snapshot) {
    state = next;
    listeners.forEach((listener) => listener());
  }
  function save(game: Save, marking = state.marking) {
    try {
      storage.save(game);
    } catch {
      publish({ game, marking, error: 'save' });
      return;
    }
    publish({ game, marking, error: null });
  }
  function saveRound(round: Round, marking: boolean) {
    const { game } = state;
    const { selected, mode, rounds } = game;
    save(
      { ...game, rounds: { ...rounds, [mode]: { ...rounds[mode], [selected]: round } } },
      marking,
    );
  }
  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setMarking(marking: boolean) {
      publish({ ...state, marking });
    },
    select(selected: Water['id']) {
      save({ ...state.game, selected }, false);
    },
    setMode(mode: Mode) {
      save({ ...state.game, mode }, false);
    },
    move(water: Water, index: number, action: 'scan' | 'mark') {
      const { selected, mode, rounds } = state.game;
      if (water.id !== selected) return;
      const round = rounds[mode][selected];
      const next = play(round, water, index, action, Date.now(), Math.random, mode);
      if (next !== round) saveRound(next, state.marking);
    },
    restart() {
      saveRound(blankRound(), false);
    },
    retry() {
      if (state.error === 'load') publish(read());
      else if (state.error === 'save') save(state.game);
    },
  };
}

export type FishSweepSession = ReturnType<typeof createFishSweepSession>;
