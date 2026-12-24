import { createStore } from 'zustand/vanilla';
import {
  newGame,
  slide,
  startRound,
  undo,
  type Game,
  type GameStorage,
  type Level,
  type Move,
  type Round,
} from '@/domain/huarong';

type State = { game: Game; error: 'load' | 'save' | null };

export function createHuarongSession(storage: GameStorage) {
  function read(): State {
    try {
      return { game: storage.load() ?? newGame(), error: null };
    } catch {
      return { game: newGame(), error: 'load' };
    }
  }
  const store = createStore<State>(read);
  function save(game: Game) {
    try {
      storage.save(game);
    } catch {
      store.setState({ game, error: 'save' });
      return;
    }
    store.setState({ game, error: null });
  }
  function update(change: (round: Round, level: Level) => Round) {
    const { game } = store.getState();
    const { rounds, level } = game;
    const next = change(rounds[level], level);
    if (next !== rounds[level]) save({ level, rounds: { ...rounds, [level]: next } });
  }
  return {
    store,
    select(level: Level) {
      save({ ...store.getState().game, level });
    },
    move(move: Move) {
      update((round) => slide(round, move));
    },
    undo() {
      update(undo);
    },
    restart() {
      update((round, level) => startRound(level, round.best));
    },
    retry() {
      const { game, error } = store.getState();
      if (error === 'load') store.setState(read());
      else if (error === 'save') save(game);
    },
  };
}
export type HuarongSession = ReturnType<typeof createHuarongSession>;
