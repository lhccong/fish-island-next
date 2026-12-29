import { createContext, useContext } from 'react';
import {
  ChartNoAxesCombined,
  Dices,
  Diamond,
  Fish,
  House,
  Gem,
  Hexagon,
  Bubbles,
  Sparkles,
  PanelsTopLeft,
  FishSymbol,
  Grid3X3,
  LampDesk,
  Crown,
  Layers2,
  PawPrint,
  Pencil,
  Spade,
  Sprout,
  Ticket,
  UsersRound,
  Worm,
} from 'lucide-react';

export type GameId =
  | 'town'
  | 'jade'
  | 'survivor'
  | 'bubbles'
  | 'matchThree'
  | 'huarong'
  | 'snake'
  | 'fishSweep'
  | 'solitaire'
  | 'fortune'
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
  | 'scratch'
  | '2048';
export const gameTitles: Record<GameId, string> = {
  town: '摸鱼小镇',
  jade: '一刀暴富',
  survivor: '摸鱼幸存者',
  bubbles: '海底泡泡龙',
  matchThree: '海岛消消乐',
  huarong: '摸鱼华容道',
  snake: '贪吃蛇',
  fishSweep: '扫鱼',
  solitaire: '摸鱼纸牌',
  fortune: '每日摸鱼运势',
  scratch: '摸鱼刮刮乐',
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
  town: House,
  jade: Gem,
  survivor: Hexagon,
  bubbles: Bubbles,
  matchThree: Sparkles,
  huarong: PanelsTopLeft,
  snake: Worm,
  fishSweep: FishSymbol,
  solitaire: Diamond,
  fortune: Fish,
  scratch: Ticket,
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
