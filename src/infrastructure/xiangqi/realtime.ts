import {
  colOf,
  columns,
  isPieceType,
  isXiangqiRoom,
  rowOf,
  rows,
  supportsXiangqiSpectators,
  type OnlineCommand,
  type OnlineEvent,
  type OnlinePort,
  type PublicMove,
  type Variant,
  type XiangqiPlayer,
} from '@/domain/xiangqi';

const record = (value: unknown) =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
const numericId = (value: unknown) =>
  typeof value === 'string' && /^\d{1,20}$/.test(value) ? value : '';
const identifier = (value: unknown) =>
  typeof value === 'string' && /^[a-z0-9_-]{1,64}$/i.test(value) ? value : '';
const decodeSquare = (value: unknown) => {
  const p = record(value);
  if (
    typeof p?.row !== 'number' ||
    typeof p.col !== 'number' ||
    !Number.isInteger(p.row) ||
    !Number.isInteger(p.col) ||
    p.row < 0 ||
    p.row >= rows ||
    p.col < 0 ||
    p.col >= columns
  )
    return null;
  return p.row * columns + p.col;
};

function decodeMove(data: Record<string, unknown>): PublicMove | null {
  if (data.player !== 'red' && data.player !== 'black') return null;
  const from = decodeSquare(data.from);
  const to = decodeSquare(data.to);
  if (from === null || to === null) return null;
  const reveal = data.isHiddenPiece === true ? data.pieceType : undefined;
  if (data.isHiddenPiece === true && !isPieceType(reveal)) return null;
  const number = data.number;
  if (
    number !== undefined &&
    (typeof number !== 'number' || !Number.isSafeInteger(number) || number < 1)
  )
    return null;
  return {
    side: data.player,
    move: { from, to },
    ...(isPieceType(reveal) ? { reveal } : {}),
    ...(typeof number === 'number' ? { number } : {}),
  };
}

function player(value: unknown, fallback: string): XiangqiPlayer {
  const info = record(value);
  const name = info?.name ?? info?.userName;
  const avatar = info?.avatar ?? info?.userAvatar;
  return {
    name: typeof name === 'string' && name.trim() ? name.slice(0, 100) : fallback,
    avatar: typeof avatar === 'string' && /^https?:\/\//i.test(avatar) ? avatar : null,
  };
}

export function decodeXiangqiEvent(raw: unknown): OnlineEvent | null {
  if (typeof raw !== 'string' || raw.length > 400000) return null;
  let frame: ReturnType<typeof record>;
  try {
    frame = record(JSON.parse(raw));
  } catch {
    return null;
  }
  if (!frame) return null;
  if (frame.type === 'error' && typeof frame.data === 'string')
    return { type: 'error', message: frame.data.slice(0, 160) };
  const data = record(frame.data);
  if (!data || typeof data.roomId !== 'string' || !isXiangqiRoom(data.roomId)) return null;
  const roomId = data.roomId;
  const managed = supportsXiangqiSpectators(roomId);
  if (!managed && (data.spectatable === true || data.gameType === 'xiangqi')) return null;
  const variant: Variant = data.gameType === 'hidden' ? 'hidden' : 'normal';
  const requestId = identifier(data.requestId);
  if (frame.type === 'createChessRoom') return { type: 'created', roomId, variant };
  if (frame.type === 'joinSuccess') {
    const opponentId = numericId(data.playerId);
    return opponentId
      ? {
          type: 'joined',
          roomId,
          variant,
          opponentId,
          opponent: player(data.playerInfo, ''),
          ...(requestId ? { requestId } : {}),
        }
      : null;
  }
  if (frame.type === 'moveChess') {
    const move = decodeMove(data);
    return move && (!managed || move.number) ? { type: 'move', roomId, ...move } : null;
  }
  if (!managed) return null;
  if (frame.type === 'chessRoomClosed') return { type: 'closed', roomId };
  if (frame.type === 'chessMoveRejected' && typeof data.message === 'string')
    return { type: 'rejected', roomId, message: data.message.slice(0, 160) };
  if (frame.type === 'chessWatchMove') {
    const payload = record(data.move);
    const move = payload && decodeMove(payload);
    return move?.number && data.number === move.number
      ? { type: 'watchMove', roomId, ...move }
      : null;
  }
  if (!requestId) return null;
  if (frame.type === 'chessWatchError' && typeof data.message === 'string')
    return { type: 'watchError', roomId, requestId, message: data.message.slice(0, 160) };
  if (
    frame.type !== 'chessWatched' ||
    !Array.isArray(data.moves) ||
    data.moves.length > 2048 ||
    !record(data.red) ||
    !record(data.black)
  )
    return null;
  const moves: PublicMove[] = [];
  for (const [index, item] of data.moves.entries()) {
    const payload = record(item);
    const move = payload && decodeMove(payload);
    if (!move || move.number !== index + 1) return null;
    moves.push(move);
  }
  return {
    type: 'watched',
    roomId,
    requestId,
    variant,
    moves,
    players: { red: player(data.red, '红方'), black: player(data.black, '黑方') },
  };
}

function encode(command: OnlineCommand) {
  const frame = (
    type: string,
    content: unknown,
    userId: string | number = -1,
    watchRequestId?: string,
  ) => ({
    type: 2,
    userId,
    data: { type, content, ...(watchRequestId ? { watchRequestId } : {}) },
  });
  if (command.type === 'create')
    return frame('createChessRoom', {
      gameType: 'xiangqi',
      variant: command.variant,
      spectatable: true,
    });
  if (command.type === 'join') return frame('joinRoom', command.roomId, -1, command.requestId);
  if (command.type === 'watch')
    return frame('watchChess', { roomId: command.roomId, requestId: command.requestId });
  if (command.type === 'leave') return frame('leaveChessRoom', command.roomId);
  const point = (index: number) => ({ row: rowOf(index), col: colOf(index) });
  const managed = supportsXiangqiSpectators(command.roomId);
  return frame(
    'moveChess',
    {
      roomId: command.roomId,
      from: point(command.move.from),
      to: point(command.move.to),
      player: command.side,
      ...(!managed
        ? {
            pieceType: command.piece,
            isHiddenPiece: command.hidden,
            ...(command.hidden ? { pieceInfo: { type: command.piece, player: command.side } } : {}),
          }
        : {}),
      number: command.number,
    },
    managed ? -1 : command.opponentId,
  );
}

export function createXiangqiRelay() {
  let send: ((frame: unknown) => boolean) | null = null;
  const listeners = new Set<{
    event: (value: OnlineEvent) => void;
    connection: (connected: boolean) => void;
  }>();
  const port: OnlinePort = {
    connected: () => send !== null,
    send: (command) => send?.(encode(command)) ?? false,
    subscribe(event, connection) {
      const listener = { event, connection };
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
  return {
    port,
    receive(raw: unknown) {
      if (
        !listeners.size ||
        typeof raw !== 'string' ||
        !/"(?:createChessRoom|joinSuccess|moveChess|chessWatched|chessWatchError|chessWatchMove|chessRoomClosed|chessMoveRejected|error)"/.test(
          raw,
        )
      )
        return;
      const event = decodeXiangqiEvent(raw);
      if (event) listeners.forEach((listener) => listener.event(event));
    },
    connection(connected: boolean, sender: ((frame: unknown) => boolean) | null) {
      const previous = port.connected();
      send = connected ? sender : null;
      if (port.connected() !== previous)
        listeners.forEach((listener) => listener.connection(port.connected()));
    },
  };
}
