import type { Kind } from './catalog';
import type { Point } from './land';

type Civilization = {
  title: string;
  islands: readonly { name: string; best: number }[];
  stages: readonly [number, string][];
  industries: readonly Kind[];
  crops: Kind[];
  timber: Kind[];
  workshops: Kind[];
  markets: Kind[];
  housing: Kind[];
  weather: readonly ('晴' | '雨' | '海风')[];
  prices: readonly number[];
  targetPrice: number;
  plots: Point[];
  materials: [string, string, string];
};

export const civilizations = {
  coast: {
    title: '海岛文明',
    islands: [
      { name: '稻穗屿', best: 0 },
      { name: '青松岛', best: 1 },
      { name: '白帆湾', best: 2 },
    ],
    stages: [
      [3, '渔火营地'],
      [5, '海滨村落'],
      [9, '商贸小镇'],
      [15, '繁荣港城'],
    ],
    industries: ['farm', 'bakery', 'mill', 'market', 'inn', 'garden', 'factory', 'cafe'],
    crops: ['farm', 'garden'],
    timber: ['mill'],
    workshops: ['bakery', 'factory'],
    markets: ['market', 'cafe'],
    housing: ['inn'],
    weather: ['晴', '海风', '晴', '雨', '雨', '晴', '海风', '晴'],
    prices: [8, 10, 9, 12],
    targetPrice: 10,
    plots: [780, 876, 684, 972, 588, 492, 396, 300]
      .flatMap((x) => [456, 576, 336, 696].map((y) => ({ x, y })))
      .sort((a, b) => Math.hypot(a.x - 780, a.y - 480) - Math.hypot(b.x - 780, b.y - 480)),
    materials: ['粮食', '木材', '货物'],
  },
} satisfies Record<string, Civilization>;
export type CivilizationId = keyof typeof civilizations;
export const civilization = (id: CivilizationId): Civilization => civilizations[id];
