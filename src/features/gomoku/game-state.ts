import {
  emptyBoard,
  opposite,
  placeStone,
  winningLine,
  type Board,
  type ConnectionStatus,
  type GomokuEvent,
  type GomokuPlayer,
  type Move,
  type Point,
  type RematchAction,
  type Stone,
} from '@/domain/gomoku';

export interface GameState {
  mode: 'online' | 'single' | 'spectator';
  phase:
    | 'lobby'
    | 'creating'
    | 'joining'
    | 'loading-watch'
    | 'waiting'
    | 'playing'
    | 'finished'
    | 'interrupted';
  connection: ConnectionStatus;
  roomId: string;
  round: number;
  revision: number;
  invitation: 'incoming' | 'outgoing' | null;
  submitting: RematchAction | null;
  opponentId: string;
  opponentName: string;
  opponentAvatar: string | null;
  color: Stone;
  turn: Stone;
  board: Board;
  moves: readonly Move[];
  line: readonly Point[];
  winner: Stone | 'draw' | null;
  error: string;
  notice: string;
  thinking: boolean;
  spectatable: boolean;
  watchedPlayers: Record<Stone, GomokuPlayer> | null;
}

export function initialGameState(connection: ConnectionStatus): GameState {
  return {
    mode: 'online',
    phase: 'lobby',
    connection,
    roomId: '',
    round: 0,
    revision: 0,
    invitation: null,
    submitting: null,
    opponentId: '',
    opponentName: '岛友',
    opponentAvatar: null,
    color: 'black',
    turn: 'black',
    board: emptyBoard(),
    moves: [],
    line: [],
    winner: null,
    error: '',
    notice: '',
    thinking: false,
    spectatable: false,
    watchedPlayers: null,
  };
}

export function practiceGameState(connection: ConnectionStatus, color: Stone): GameState {
  return { ...initialGameState(connection), mode: 'single', phase: 'playing', color };
}

export function canPlay(state: GameState) {
  return (
    state.mode !== 'spectator' &&
    state.phase === 'playing' &&
    state.turn === state.color &&
    !state.thinking
  );
}

export function lastPracticeMove(state: GameState) {
  if (state.mode !== 'single') return -1;
  return state.moves.findLastIndex((move) => move.player === state.color);
}

export function undoPracticeMove(state: GameState): GameState | null {
  const index = lastPracticeMove(state);
  if (index < 0) return null;
  const board = state.board.map((row) => [...row]);
  for (const move of state.moves.slice(index)) board[move.row]![move.col] = null;
  return {
    ...state,
    board,
    moves: state.moves.slice(0, index),
    phase: 'playing',
    turn: state.color,
    thinking: false,
    winner: null,
    line: [],
  };
}

export function playMove(state: GameState, move: Move): GameState | null {
  if (state.turn !== move.player || state.winner) return null;
  const board = placeStone(state.board, move, move.player);
  if (!board) return null;
  const moves = [...state.moves, move];
  const line = winningLine(board, move, move.player);
  const winner = line.length ? move.player : moves.length === board.length ** 2 ? 'draw' : null;
  return {
    ...state,
    board,
    moves,
    line,
    winner,
    phase: winner ? 'finished' : 'playing',
    turn: opposite(move.player),
    thinking: false,
    error: '',
  };
}

export function replayWatchSnapshot(
  state: GameState,
  event: Extract<GomokuEvent, { type: 'watched' }>,
): GameState | null {
  let snapshot: GameState = {
    ...state,
    phase: 'playing',
    spectatable: true,
    watchedPlayers: event.players,
    round: event.round ?? 0,
  };
  for (const move of event.moves) {
    const next = playMove(snapshot, move);
    if (!next) return null;
    snapshot = next;
  }
  return snapshot;
}
