import { createStore } from 'zustand/vanilla';
import { start, play, outcome, type Game, type GameStorage } from '@/domain/match-three';

type State = { game: Game; error: 'load' | 'save' | null };

export function createMatchSession(
  storage: GameStorage,
  random = Math.random,
  onSwap?: (from: number, to: number, game: Game) => void,
) {
  function load(): State {
    try {
      return { game: storage.load() ?? start(1, 0, random), error: null };
    } catch {
      return { game: start(), error: 'load' };
    }
  }
  const store = createStore<State>(load);
  function save(game: Game) {
    try {
      storage.save(game);
    } catch {
      store.setState({ game, error: 'save' });
      return;
    }
    store.setState({ game, error: null });
  }
  return {
    store,
    swap(from: number, to: number) {
      const turn = play(store.getState().game, from, to, random);
      if (turn) {
        onSwap?.(from, to, turn.game);
        save(turn.game);
      }
      return turn;
    },
    restart() {
      const game = store.getState().game;
      save(start(game.level + (outcome(game) === 'won' ? 1 : 0), game.best));
    },
    retry() {
      const { game, error } = store.getState();
      if (error === 'load') store.setState(load());
      else if (error === 'save') save(game);
    },
  };
}
export type MatchSession = ReturnType<typeof createMatchSession>;
