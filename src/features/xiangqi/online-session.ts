import {
  applyPublicMove,
  boardOf,
  isXiangqiRoom,
  newOnlineRound,
  otherSide,
  playTurn,
  replayPublicMoves,
  supportsXiangqiSpectators,
  turnSide,
  type Move,
  type OnlineCommand,
  type OnlineEvent,
  type OnlinePort,
  type Round,
  type Side,
  type SpectatorPlayers,
  type Variant,
  type XiangqiPlayer,
} from '@/domain/xiangqi';

type Spectating = {
  phase: 'spectating' | 'watch-paused';
  roomId: string;
  round: Round;
  players: SpectatorPlayers;
  closed?: boolean;
};
export type ActiveRoom =
  | { phase: 'waiting'; roomId: string; round: Round }
  | {
      phase: 'playing' | 'paused';
      roomId: string;
      side: Side;
      opponentId: string;
      opponent: XiangqiPlayer;
      round: Round;
      pending: boolean;
    }
  | Spectating;
type Room =
  | { phase: 'lobby' }
  | { phase: 'creating'; variant: Variant }
  | { phase: 'joining' | 'watching'; roomId: string; requestId?: string; previous?: Spectating }
  | ActiveRoom;

export function createOnlineSession(port: OnlinePort) {
  let userId = '';
  let requestNumber = 0;
  let state: { room: Room; connected: boolean; error: string } = {
    room: { phase: 'lobby' },
    connected: port.connected(),
    error: '',
  };
  const listeners = new Set<() => void>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  function update(room: Room, error = '', connected = port.connected()) {
    state = { room, connected, error };
    listeners.forEach((listener) => listener());
  }
  function release(room: Room) {
    if ('roomId' in room && supportsXiangqiSpectators(room.roomId))
      port.send({ type: 'leave', roomId: room.roomId });
  }
  function lobby(error = '') {
    clearTimeout(timer);
    update({ phase: 'lobby' }, error);
  }
  function failWatch(room: Extract<Room, { phase: 'joining' | 'watching' }>, message: string) {
    clearTimeout(timer);
    release(room);
    if (room.previous) update(room.previous, message);
    else lobby(message);
  }

  function receive(event: OnlineEvent) {
    const { room } = state;
    if (!userId) return;
    if (event.type === 'error') {
      if (room.phase === 'creating' || room.phase === 'joining') lobby(event.message);
      return;
    }
    if (event.type === 'created') {
      if (room.phase === 'creating' && event.variant === room.variant) {
        clearTimeout(timer);
        update({
          phase: 'waiting',
          roomId: event.roomId,
          round: newOnlineRound(event.variant, 'both'),
        });
      }
      return;
    }
    if (!('roomId' in room) || room.roomId !== event.roomId) return;
    if (event.type === 'watched' || event.type === 'watchError') {
      if (
        (room.phase !== 'joining' && room.phase !== 'watching') ||
        event.requestId !== room.requestId
      )
        return;
      if (event.type === 'watchError') {
        failWatch(room, event.message);
        return;
      }
      const round = replayPublicMoves(event.variant, event.moves);
      if (!round) {
        failWatch(room, '观战棋谱校验失败，请重新进入。');
        return;
      }
      clearTimeout(timer);
      update({ phase: 'spectating', roomId: room.roomId, round, players: event.players });
      return;
    }
    if (event.type === 'joined' && (room.phase === 'waiting' || room.phase === 'joining')) {
      if (room.phase === 'joining' && room.requestId !== event.requestId) return;
      if (event.opponentId === userId) {
        lobby('请让另一位岛友加入房间。');
        return;
      }
      clearTimeout(timer);
      const side = room.phase === 'waiting' ? 'red' : 'black';
      const round = newOnlineRound(
        event.variant,
        supportsXiangqiSpectators(room.roomId) ? 'both' : otherSide(side),
      );
      update({
        phase: 'playing',
        roomId: room.roomId,
        side,
        opponentId: event.opponentId,
        opponent: event.opponent,
        round,
        pending: false,
      });
    } else if (event.type === 'watchMove' && room.phase === 'spectating') {
      if (event.number !== undefined && event.number <= room.round.turns.length) return;
      const round = applyPublicMove(room.round, event);
      if (round === room.round)
        update({ ...room, phase: 'watch-paused' }, '观战棋谱缺步，请重新观战。');
      else update({ ...room, round });
    } else if (event.type === 'move' && room.phase === 'playing') {
      const managed = supportsXiangqiSpectators(room.roomId);
      if (
        (!managed && event.side === room.side) ||
        (event.number !== undefined && event.number <= room.round.turns.length)
      )
        return;
      const round = applyPublicMove(room.round, event);
      if (round === room.round) {
        if (managed) {
          clearTimeout(timer);
          update({ ...room, phase: 'paused' }, '棋谱未能同步，请重新组局。');
        }
        return;
      }
      clearTimeout(timer);
      update({ ...room, pending: false, round });
    } else if (event.type === 'rejected' && room.phase === 'playing') {
      clearTimeout(timer);
      update({ ...room, pending: false }, event.message);
    } else if (event.type === 'closed') {
      clearTimeout(timer);
      if (room.phase === 'spectating' || room.phase === 'watch-paused')
        update({ ...room, phase: 'watch-paused', closed: true }, '房间已关闭，当前棋谱已保留。');
      else if (room.phase === 'playing' || room.phase === 'paused')
        update({ ...room, phase: 'paused' }, '对手已离开，当前棋谱已保留。');
      else lobby('房间已关闭。');
    }
  }

  const dispose = port.subscribe(receive, (connected) => {
    const { room } = state;
    if (!connected && room.phase === 'playing') {
      clearTimeout(timer);
      update({ ...room, phase: 'paused' }, '连接已中断，棋谱已保留。请重新创建或加入房间。', false);
    } else if (!connected && room.phase === 'spectating') {
      update({ ...room, phase: 'watch-paused' }, '连接已中断，恢复连接后可以重新观战。', false);
    } else if (!connected && room.phase === 'watching') {
      failWatch(room, '连接已中断，请重新观战。');
    } else if (
      !connected &&
      room.phase !== 'lobby' &&
      room.phase !== 'paused' &&
      room.phase !== 'watch-paused'
    ) {
      lobby('连接已中断，请重新组局。');
    } else update(room, state.error, connected);
  });

  function request(command: OnlineCommand, pending: Room) {
    if (!userId) return;
    if (!port.send(command)) {
      update(state.room, '连接尚未就绪，请稍后重试。');
      return;
    }
    update(pending);
    timer = setTimeout(() => {
      if (pending.phase === 'watching' || pending.phase === 'joining')
        failWatch(
          pending,
          pending.phase === 'watching' ? '观战请求超时，请重试。' : '房间请求超时，请重试。',
        );
      else lobby('房间请求超时，请重试。');
    }, 10000);
  }
  return {
    snapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    account(id: string) {
      if (id !== userId) {
        userId = id;
        lobby();
      }
    },
    create(variant: Variant) {
      if (state.room.phase === 'lobby')
        request({ type: 'create', variant }, { phase: 'creating', variant });
    },
    join(roomId: string, fromInvitation = false) {
      if (state.room.phase !== 'lobby') return;
      if (!isXiangqiRoom(roomId)) {
        lobby('请输入有效的象棋房间号。');
        return;
      }
      const correlation =
        fromInvitation && supportsXiangqiSpectators(roomId)
          ? { requestId: `x-${++requestNumber}` }
          : {};
      request(
        { type: 'join', roomId, ...correlation },
        { phase: 'joining', roomId, ...correlation },
      );
    },
    watch(roomId: string) {
      const { room } = state;
      if (room.phase !== 'lobby' && room.phase !== 'watch-paused') return;
      if (!supportsXiangqiSpectators(roomId)) {
        update(room, '该房间暂不支持观战，请让棋手重新建房。');
        return;
      }
      const requestId = `x-${++requestNumber}`;
      request(
        { type: 'watch', roomId, requestId },
        {
          phase: 'watching',
          roomId,
          requestId,
          ...(room.phase === 'watch-paused' ? { previous: room } : {}),
        },
      );
    },
    leave() {
      release(state.room);
      lobby();
    },
    move(move: Move) {
      const { room } = state;
      if (room.phase !== 'playing' || room.pending || turnSide(room.round) !== room.side) return;
      const piece = boardOf(room.round)[move.from];
      if (!piece) return;
      const round = playTurn(room.round, move);
      if (round === room.round) return;
      const sent = port.send({
        type: 'move',
        roomId: room.roomId,
        opponentId: room.opponentId,
        side: room.side,
        move,
        piece: piece.type,
        hidden: !!piece.covered,
        number: round.turns.length,
      });
      if (!sent) {
        update({ ...room, phase: 'paused' }, '着法未发送，棋谱已保留。请重新组局。');
      } else if (supportsXiangqiSpectators(room.roomId)) {
        update({ ...room, pending: true });
        timer = setTimeout(
          () => update({ ...room, phase: 'paused' }, '未收到着法确认，请重新组局。'),
          10000,
        );
      } else update({ ...room, round });
    },
    dispose() {
      clearTimeout(timer);
      dispose();
    },
  };
}

export type OnlineSession = ReturnType<typeof createOnlineSession>;
