import { afterEach, expect, it, vi } from 'vitest';
import { emptyBoard, type Stone } from '@/domain/gomoku';
import { createGomokuController } from './controller';
import { initialGameState, playMove } from './game-state';

afterEach(() => vi.useRealTimers());

function practice(color: Stone) {
  vi.useFakeTimers();
  const game = createGomokuController({
    status: () => 'connected',
    send: () => {
      throw new Error('Practice must not send room commands');
    },
    subscribe: () => () => {},
  });
  game.single(color);
  return game;
}

it('cancels the pending reply even if a different move is played immediately', () => {
  const game = practice('black');
  game.move({ row: 7, col: 7 });
  vi.advanceTimersByTime(200);
  game.undo();
  expect(game.store.getState()).toMatchObject({
    board: emptyBoard(),
    moves: [],
    turn: 'black',
    thinking: false,
  });
  expect(game.move({ row: 6, col: 6 })).toBe(true);
  vi.advanceTimersByTime(150);
  expect(game.store.getState().moves).toHaveLength(1);
  vi.advanceTimersByTime(200);
  expect(game.store.getState().moves).toHaveLength(2);
  game.undo();
  game.undo();
  expect(game.store.getState().board).toEqual(emptyBoard());
});

it('keeps the computer opening across repeated undo and starts fresh as white', () => {
  const game = practice('white');
  game.undo();
  vi.advanceTimersByTime(350);
  const opening = game.store.getState();
  expect(opening.moves).toEqual([{ row: 7, col: 7, player: 'black' }]);
  game.move({ row: 7, col: 8 });
  vi.advanceTimersByTime(350);
  const firstRound = game.store.getState();
  game.move({ row: 0, col: 0 });
  vi.advanceTimersByTime(350);
  game.undo();
  expect(game.store.getState()).toEqual(firstRound);
  game.undo();
  game.undo();
  expect(game.store.getState()).toEqual(opening);
  game.move({ row: 7, col: 8 });
  vi.advanceTimersByTime(200);
  game.single('white');
  vi.advanceTimersByTime(150);
  expect(game.store.getState().moves).toEqual([]);
  vi.advanceTimersByTime(200);
  expect(game.store.getState()).toEqual(opening);
  expect(vi.getTimerCount()).toBe(0);
});

it.each(['black', 'white'] as const)(
  'reopens a finished game for %s without a stale win line',
  (color) => {
    const game = practice('black');
    let state = game.store.getState();
    for (let col = 0; col < 5; col++) {
      state = playMove(state, { row: 1, col, player: 'black' })!;
      if (col < 4) state = playMove(state, { row: 0, col, player: 'white' })!;
    }
    expect(state.winner).toBe('black');
    game.store.setState({ ...state, color });
    game.undo();
    expect(game.store.getState()).toMatchObject({
      phase: 'playing',
      turn: color,
      winner: null,
      line: [],
    });
    expect(game.store.getState().board[1]![4]).toBeNull();
    expect(game.move({ row: 1, col: 4 })).toBe(true);
    game.dispose();
  },
);

it.each(['online', 'spectator'] as const)('does not change a %s game', (mode) => {
  const game = practice('black');
  const state = playMove(
    { ...initialGameState('connected'), mode, phase: 'playing' },
    {
      row: 7,
      col: 7,
      player: 'black',
    },
  )!;
  game.store.setState(state, true);
  game.undo();
  expect(game.store.getState()).toBe(state);
});
