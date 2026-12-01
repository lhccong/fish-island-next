import { createContext, useContext } from 'react';
import {
  ChartNoAxesCombined,
  Dices,
  Grid3X3,
  LampDesk,
  PawPrint,
  Pencil,
  Spade,
  Sprout,
  UsersRound,
} from 'lucide-react';

export type GameId =
  'farm' | 'pet' | 'life' | 'stock' | 'gomoku' | 'undercover' | 'draw' | 'landlords' | 'dark-room';
export const gameTitles: Record<GameId, string> = {
  farm: '摸鱼农场',
  pet: '伙伴营地',
  life: '人生重开模拟器',
  stock: '摸鱼股市',
  gomoku: '五子棋',
  undercover: '谁是卧底',
  draw: '你画我猜',
  landlords: '斗地主',
  'dark-room': '小黑屋模拟器',
};
export const gameIcons = {
  farm: Sprout,
  pet: PawPrint,
  life: Dices,
  stock: ChartNoAxesCombined,
  gomoku: Grid3X3,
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
