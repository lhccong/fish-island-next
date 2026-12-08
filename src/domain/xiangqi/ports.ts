import type { Move, PieceType, Side, Variant } from './board';
import type { LocalRound, PublicMove } from './round';

export interface StoragePort {
  read(): LocalRound | null;
  write(round: LocalRound): void;
}

export const supportsXiangqiSpectators = (roomId: string) => /^x-[a-z0-9_-]{1,62}$/i.test(roomId);
export const isXiangqiRoom = (roomId: string) =>
  /^\d{1,20}$/.test(roomId) || supportsXiangqiSpectators(roomId);

export type XiangqiPlayer = Readonly<{ name: string; avatar: string | null }>;
export type SpectatorPlayers = Readonly<Record<Side, XiangqiPlayer>>;

export type OnlineCommand =
  | { type: 'create'; variant: Variant }
  | { type: 'join'; roomId: string; requestId?: string }
  | { type: 'watch'; roomId: string; requestId: string }
  | { type: 'leave'; roomId: string }
  | {
      type: 'move';
      roomId: string;
      opponentId: string;
      side: Side;
      move: Move;
      piece: PieceType;
      hidden: boolean;
      number: number;
    };

export type OnlineEvent =
  | { type: 'created'; roomId: string; variant: Variant }
  | {
      type: 'joined';
      roomId: string;
      variant: Variant;
      opponentId: string;
      opponent: XiangqiPlayer;
      requestId?: string;
    }
  | ({ type: 'move' | 'watchMove'; roomId: string } & PublicMove)
  | {
      type: 'watched';
      roomId: string;
      requestId: string;
      variant: Variant;
      players: SpectatorPlayers;
      moves: PublicMove[];
    }
  | { type: 'watchError'; roomId: string; requestId: string; message: string }
  | { type: 'closed'; roomId: string }
  | { type: 'rejected'; roomId: string; message: string }
  | { type: 'error'; message: string };

export interface OnlinePort {
  connected(): boolean;
  send(command: OnlineCommand): boolean;
  subscribe(
    event: (value: OnlineEvent) => void,
    connection: (connected: boolean) => void,
  ): () => void;
}
