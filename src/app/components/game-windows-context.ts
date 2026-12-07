import { createContext, useContext } from 'react';
import {
  ChartNoAxesCombined,
  Dices,
  Grid3X3,
  LampDesk,
  Crown,
  Layers2,
  PawPrint,
  Pencil,
  Spade,
  Sprout,
  UsersRound,
} from 'lucide-react';

export type GameId =
  | 'farm'
  | 'pet'
  | 'life'
  | 'stock'
  | 'gomoku'
  | 'xiangqi'
  | 'undercover'
  | 'draw'
  | 'landlords'
  | 'dark-room'
  | '2048';
export const gameTitles: Record<GameId, string> = {
  '2048': '2048',
  farm: '摸鱼农场',
  pet: '伙伴营地',
  life: '人生重开模拟器',
  stock: '摸鱼股市',
  gomoku: '五子棋',
  xiangqi: '中国象棋',
  undercover: '谁是卧底',
  draw: '你画我猜',
  landlords: '斗地主',
  'dark-room': '小黑屋模拟器',
};
export const gameIcons = {
  '2048': Layers2,
  farm: Sprout,
  pet: PawPrint,
  life: Dices,
  stock: ChartNoAxesCombined,
  gomoku: Grid3X3,
  xiangqi: Crown,
  undercover: UsersRound,
  draw: Pencil,
  landlords: Spade,
  'dark-room': LampDesk,
};
export const GameWindowsContext = createContext<(id: GameId, origin?: HTMLElement) => void>(
  () => {},
);
export const OpenedGameWindowsContext = createContext<readonly GameId[]>([]);
export function useIsGameWindowOpen(game: GameId) {
  return useContext(OpenedGameWindowsContext).includes(game);
}
export function useGameWindows() {
  return useContext(GameWindowsContext);
}
