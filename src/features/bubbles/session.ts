import { createStore } from 'zustand/vanilla';
import {
  levelCount,
  shoot,
  start,
  status,
  swap,
  type Game,
  type StoragePort,
} from '@/domain/bubbles';

type State = { game: Game; error: 'load' | 'save' | null };
export function createBubbleSession(storage: StoragePort) {
  function read(): State {
    try {
      return { game: storage.load() ?? start(), error: null };
    } catch {
      return { game: start(), error: 'load' };
    }
  }
  const store = createStore<State>(read);
  function save(game: Game) {
    try {
      storage.save(game);
      store.setState({ game, error: null });
    } catch {
      store.setState({ game, error: 'save' });
    }
  }
  return {
    store,
    fire(degrees: number) {
      const { game } = store.getState();
      const turn = shoot(game, degrees, Math.random);
      if (turn) save(turn.game);
      return turn;
    },
    swap() {
      const { game } = store.getState();
      const changed = swap(game);
      if (changed !== game) save(changed);
    },
    restart() {
      const { game } = store.getState();
      const level = status(game) === 'cleared' ? (game.level % levelCount) + 1 : game.level;
      save(start(level, game.best));
    },
    retry() {
      const { game, error } = store.getState();
      if (error === 'load') store.setState(read());
      if (error === 'save') save(game);
    },
  };
}
export type BubbleSession = ReturnType<typeof createBubbleSession>;
