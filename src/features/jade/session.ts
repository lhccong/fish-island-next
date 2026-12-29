import { createStore } from 'zustand/vanilla';
import {
  createFace,
  makeStone,
  play,
  start,
  type Game,
  type JadeStorage,
  type Move,
} from '@/domain/jade';

export function nextSeed() {
  return Math.floor(Math.random() * 0x100000000);
}
type Snapshot = { game: Game; error: 'read' | 'write' | null };
export function createJadeSession(storage: JadeStorage) {
  function load(): Snapshot {
    try {
      return { game: storage.read() ?? start(nextSeed()), error: null };
    } catch {
      return { game: start(nextSeed()), error: 'read' };
    }
  }
  const store = createStore<Snapshot>(load);
  let dirty = false;
  function save(game: Game) {
    dirty = false;
    try {
      storage.write(game);
      store.setState({ game, error: null });
    } catch {
      store.setState({ game, error: 'write' });
    }
  }
  let cached: { seed: number; index: number; face: ReturnType<typeof createFace> } | undefined;
  function surface(game: Game) {
    const { seed, index } = game;
    if (!cached || cached.seed !== seed || cached.index !== index) {
      cached = { seed, index, face: createFace(makeStone(seed, index)) };
    }
    return cached.face;
  }
  return {
    store,
    move(move: Move) {
      const { game, error } = store.getState();
      if (error === 'read') return;
      const updated = play(game, move, game.stage === 'owned' ? surface(game) : undefined);
      if (updated === game) return;
      if (move.type === 'grind') {
        dirty = true;
        store.setState({ game: updated });
      } else save(updated);
    },
    flush() {
      if (dirty) save(store.getState().game);
    },
    retry() {
      const { game, error } = store.getState();
      if (error === 'read') store.setState(load());
      else save(game);
    },
    replace() {
      save(start(nextSeed()));
    },
  };
}
export type JadeSession = ReturnType<typeof createJadeSession>;
