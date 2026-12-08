import { describe, expect, it } from 'vitest';
import { boardOf, newLocalRound, playTurn } from '@/domain/xiangqi';
import { createOnlineSession } from '@/features/xiangqi';
import { createXiangqiRelay, createXiangqiStorage } from '@/infrastructure/xiangqi';

describe('xiangqi persistence and legacy relay', () => {
  it('restores a concealed game without shuffling its unopened pieces', () => {
    const data = new Map<string, string>();
    const storage = createXiangqiStorage(() => ({
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => {
        data.set(key, value);
      },
    }));
    expect(storage.read()).toBeNull();
    const round = playTurn(newLocalRound({ variant: 'hidden', mode: 'local', side: 'red' }), {
      from: 54,
      to: 45,
    });
    storage.write(round);
    expect(storage.read()).toEqual(round);
    const [key] = data.keys();
    data.set(key!, data.get(key!)!.replace('"from":54', '"from":90'));
    expect(() => storage.read()).toThrow();
  });

  it('validates legacy moves and stops a live game after disconnect', () => {
    const relay = createXiangqiRelay();
    const frames: unknown[] = [];
    relay.connection(true, (frame) => {
      frames.push(frame);
      return true;
    });
    const session = createOnlineSession(relay.port);
    const receive = (type: string, data: unknown) => relay.receive(JSON.stringify({ type, data }));
    const roomId = '1234567';
    session.account('100');
    session.create('hidden');
    receive('createChessRoom', { roomId, gameType: 'hidden' });
    const waiting = session.snapshot().room;
    if (waiting.phase !== 'waiting') throw new Error('未进入等待');
    expect(waiting.round.initial.filter((piece) => piece?.covered)).toHaveLength(30);
    expect(
      waiting.round.initial.every((piece) => !piece?.covered || piece.covered === piece.type),
    ).toBe(true);
    session.move({ from: 54, to: 45 });
    expect(frames).toHaveLength(1);
    receive('joinSuccess', { roomId, gameType: 'hidden', playerId: '200' });
    expect(session.snapshot().room).toMatchObject({
      phase: 'playing',
      opponentId: '200',
      opponent: { name: '', avatar: null },
    });
    session.move({ from: 54, to: 45 });
    expect(frames[1]).toMatchObject({
      userId: '200',
      data: { type: 'moveChess', content: { roomId, number: 1, isHiddenPiece: true } },
    });
    const remote = {
      roomId,
      player: 'black',
      number: 2,
      from: { row: 3, col: 0 },
      to: { row: 4, col: 0 },
      isHiddenPiece: true,
    };
    receive('moveChess', { ...remote, pieceType: 'general' });
    receive('moveChess', { ...remote, pieceType: 'horse', number: 4 });
    receive('moveChess', { ...remote, pieceType: 'horse', to: { row: 4, col: 1 } });
    expect(session.snapshot().room).toMatchObject({
      round: { turns: [{ move: { from: 54, to: 45 } }] },
    });
    receive('moveChess', { ...remote, pieceType: 'horse' });
    receive('moveChess', { ...remote, pieceType: 'horse' });
    const room = session.snapshot().room;
    expect(room.phase).toBe('playing');
    if (room.phase !== 'playing') throw new Error('未开局');
    expect(room.round.turns).toHaveLength(2);
    expect(boardOf(room.round)[36]).toEqual({ side: 'black', type: 'horse' });
    relay.connection(false, null);
    session.move({ from: 56, to: 47 });
    expect(session.snapshot().room).toMatchObject({ phase: 'paused', round: room.round });
    session.dispose();
  });

  it('uses a correlated invitation snapshot and releases spectator membership on exit', () => {
    const relay = createXiangqiRelay();
    const frames: unknown[] = [];
    relay.connection(true, (frame) => {
      frames.push(frame);
      return true;
    });
    const session = createOnlineSession(relay.port);
    session.account('101');
    const roomId = 'x-sample';
    session.join(roomId, true);
    expect(frames[0]).toMatchObject({
      data: { type: 'joinRoom', content: roomId, watchRequestId: 'x-1' },
    });
    const receive = (type: string, data: unknown) => relay.receive(JSON.stringify({ type, data }));
    const move = {
      from: { row: 6, col: 0 },
      to: { row: 5, col: 0 },
      player: 'red',
      number: 1,
      isHiddenPiece: true,
      pieceType: 'cannon',
    };
    const snapshot = {
      roomId,
      gameType: 'hidden',
      red: { name: '合成红方', avatar: 'https://example.test/red.png' },
      black: { name: '合成黑方', avatar: 'file:///invalid.png' },
      moves: [move],
    };
    receive('chessWatched', { ...snapshot, requestId: 'older' });
    expect(session.snapshot().room.phase).toBe('joining');
    receive('chessWatched', { ...snapshot, requestId: 'x-1' });
    const room = session.snapshot().room;
    expect(room.phase).toBe('spectating');
    if (room.phase !== 'spectating') throw new Error('未进入观战');
    expect(room.players).toEqual({
      red: { name: '合成红方', avatar: 'https://example.test/red.png' },
      black: { name: '合成黑方', avatar: null },
    });
    expect(boardOf(room.round)[45]).toEqual({ side: 'red', type: 'cannon' });
    expect(boardOf(room.round)[27]).toMatchObject({ side: 'black', covered: 'soldier' });
    session.move({ from: 27, to: 36 });
    expect(frames).toHaveLength(1);
    receive('chessRoomClosed', { roomId });
    expect(session.snapshot().room).toMatchObject({
      phase: 'watch-paused',
      round: room.round,
      closed: true,
    });
    session.leave();
    expect(frames[1]).toMatchObject({ data: { type: 'leaveChessRoom', content: roomId } });
    session.dispose();
  });
});
