import {
  blankRound,
  play,
  type FishSweepStorage,
  type Save,
  type Water,
} from '@/domain/fish-sweep';

type Snapshot = { game: Save; marking: boolean; error: 'load' | 'save' | null };

export function createFishSweepSession(storage: FishSweepStorage) {
  const listeners = new Set<() => void>();
  function read(): Snapshot {
    const initial: Save = {
      selected: 'shoal',
      rounds: { shoal: blankRound(), reef: blankRound(), ocean: blankRound() },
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
    move(water: Water, index: number, action: 'scan' | 'mark') {
      const { selected, rounds } = state.game;
      if (water.id !== selected) return;
      const next = play(rounds[selected], water, index, action, Date.now(), Math.random);
      if (next !== rounds[selected]) save({ selected, rounds: { ...rounds, [selected]: next } });
    },
    restart() {
      const { selected, rounds } = state.game;
      save({ selected, rounds: { ...rounds, [selected]: blankRound() } }, false);
    },
    retry() {
      if (state.error === 'load') publish(read());
      else if (state.error === 'save') save(state.game);
    },
  };
}

export type FishSweepSession = ReturnType<typeof createFishSweepSession>;
