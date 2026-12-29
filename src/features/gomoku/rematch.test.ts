import { afterEach, expect, it, vi } from 'vitest';
import type { ConnectionStatus, GomokuEvent, GomokuPort, Move } from '@/domain/gomoku';
import { createGomokuController } from './controller';

const roomId = 'g-test';
const round = { roomId, round: 1 };
const moves: Move[] = Array.from({ length: 9 }, (_, i) => ({
  row: 7 + (i % 2),
  col: Math.floor(i / 2),
  player: i % 2 ? 'white' : 'black',
}));

function fixture(viewer = false) {
  vi.useFakeTimers();
  let receive!: (event: GomokuEvent) => void;
  let connection!: (status: ConnectionStatus) => void;
  const send = vi.fn<GomokuPort['send']>(() => true);
  const game = createGomokuController({
    send,
    status: () => 'connected',
    subscribe(event, status) {
      receive = event;
      connection = status;
      return () => {};
    },
  });
  game.start('101');
  if (viewer) {
    game.watch(roomId);
    receive({
      ...round,
      type: 'watched',
      requestId: '1',
      players: { black: { name: '甲', avatar: null }, white: { name: '乙', avatar: null } },
      moves,
    });
  } else {
    game.join(roomId);
    receive({
      ...round,
      type: 'joined',
      color: 'black',
      opponentId: '202',
      opponentName: '乙',
      spectatable: true,
    });
    game.rematch('invite');
    expect(send).toHaveBeenCalledTimes(1);
    for (const move of moves) {
      if (move.player === 'black') game.move({ row: move.row, col: move.col });
      else receive({ ...round, type: 'move', move });
    }
  }
  expect(game.store.getState().phase).toBe('finished');
  send.mockClear();
  return { game, receive, send, connection, state: game.store.getState };
}
afterEach(() => vi.useRealTimers());

it('keeps the result through retries, rejects stale invitations and starts only on server confirmation', () => {
  const { game, receive, send, state } = fixture();
  send.mockReturnValueOnce(false);
  game.rematch('invite');
  expect(state().error).toContain('发送失败');
  game.rematch('invite');
  game.rematch('invite');
  expect(send).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(12000);
  expect(state().error).toContain('超时');
  const invite = {
    ...round,
    type: 'rematch',
    action: 'invite',
    player: 'white',
    revision: 1,
  } as const;
  receive({ ...invite, roomId: 'g-other' });
  expect(state().invitation).toBeNull();
  receive(invite);
  game.rematch('cancel');
  game.rematch('invite');
  expect(send).toHaveBeenCalledTimes(2);
  receive({ ...invite, action: 'cancel', revision: 2 });
  receive(invite);
  expect(state().notice).toContain('撤回');
  expect(state().invitation).toBeNull();
  receive({ ...invite, revision: 3 });
  game.rematch('accept');
  expect(send).toHaveBeenLastCalledWith({
    ...round,
    type: 'rematch',
    action: 'accept',
    revision: 3,
  });
  expect(state().moves).toEqual(moves);
  receive({ type: 'started', roomId, round: 2 });
  expect(state()).toMatchObject({
    roomId,
    round: 2,
    color: 'white',
    turn: 'black',
    winner: null,
    line: [],
    moves: [],
    opponentId: '202',
  });
  receive({ ...round, type: 'move', move: moves[0]! });
  expect(state().moves).toHaveLength(0);
  receive({ type: 'move', roomId, round: 2, move: moves[0]! });
  receive({ type: 'started', roomId, round: 2 });
  expect(game.move({ row: 8, col: 0 })).toBe(true);
  expect(state().moves).toHaveLength(2);
  game.dispose();
  expect(vi.getTimerCount()).toBe(0);
});

it('keeps spectators read-only and swaps both players with the new round', () => {
  const { game, receive, send, state } = fixture(true);
  game.rematch('invite');
  receive({ type: 'started', roomId, round: 2 });
  expect(state().watchedPlayers?.black.name).toBe('乙');
  expect(game.move({ row: 7, col: 0 })).toBe(false);
  expect(send).not.toHaveBeenCalled();
  receive({ ...round, type: 'watchMove', number: 1, move: moves[0]! });
  expect(state().moves).toHaveLength(0);
  receive({ roomId, round: 2, type: 'watchMove', number: 1, move: moves[0]! });
  expect(state().moves).toHaveLength(1);
  game.dispose();
});

it.each(['disconnect', 'leave'])(
  'cancels pending requests on %s and preserves the result',
  (reason) => {
    const { game, receive, connection, state } = fixture();
    game.rematch('invite');
    if (reason === 'disconnect') connection('offline');
    else receive({ type: 'roomClosed', roomId });
    receive({ type: 'started', roomId, round: 2 });
    expect(state()).toMatchObject({
      spectatable: false,
      phase: 'finished',
      winner: 'black',
      submitting: null,
    });
    expect(vi.getTimerCount()).toBe(0);
    game.dispose();
  },
);
