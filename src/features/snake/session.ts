import { createStore } from 'zustand/vanilla';
import {
  advance,
  heading,
  newGame,
  offsets,
  type Direction,
  type Game,
  type SnakeStorage,
} from '@/domain/snake';

type State = { game: Game; error: 'load' | 'save' | null };

export function createSnakeSession(
  storage: SnakeStorage,
  random = Math.random,
  onStep?: (direction: Direction, game: Game) => void,
) {
  const turns: Direction[] = [];
  function read(): State {
    try {
      return { game: storage.load() ?? newGame(), error: null };
    } catch {
      return { game: newGame(), error: 'load' };
    }
  }
  const store = createStore<State>(read);
  const current = () => store.getState().game;
  function save(game: Game) {
    try {
      storage.save(game);
      store.setState({ game, error: null });
    } catch {
      store.setState({ game, error: 'save' });
    }
  }
  function pause() {
    if (current().phase !== 'running') return;
    turns.length = 0;
    save({ ...current(), phase: 'paused' });
  }
  function toggle() {
    const game = current();
    if (game.phase === 'running') return pause();
    turns.length = 0;
    const round = game.phase === 'paused' ? game : newGame(game.best);
    store.setState({
      game: { ...round, phase: 'running' },
      error: store.getState().error === 'save' ? 'save' : null,
    });
  }
  return {
    store,
    pause,
    toggle,
    turn(direction: Direction) {
      const game = current();
      if (game.phase === 'ready' || game.phase === 'paused') {
        if (offsets[direction] === -offsets[heading(game)]) return;
        toggle();
      } else if (game.phase !== 'running') return;
      const previous = turns.at(-1) ?? heading(game);
      if (turns.length < 2 && Math.abs(offsets[previous]) !== Math.abs(offsets[direction])) {
        turns.push(direction);
      }
    },
    tick() {
      const game = current();
      if (game.phase !== 'running') return;
      const direction = turns.shift() ?? heading(game);
      const next = advance(game, direction, random());
      onStep?.(direction, next);
      if (next.phase !== 'running' || next.apple !== game.apple) save(next);
      else store.setState({ game: next });
    },
    retry() {
      if (store.getState().error === 'load') store.setState(read());
      else save(current());
    },
  };
}
export type SnakeSession = ReturnType<typeof createSnakeSession>;
