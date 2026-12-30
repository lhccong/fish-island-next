export const boards = {
  snake: { metric: '单局得分', unit: '分', rule: '吃到苹果后即可结算' },
  '2048': { metric: '单局得分', unit: '分', rule: '合并得分后即可结算' },
  matchThree: { metric: '第一关得分', unit: '分', rule: '第一关过关或用完步数后结算' },
  huarong: { metric: '深海迷宫 · 最少步数', unit: '步', rule: '深海迷宫通关后结算，步数越少越好' },
} as const;

export type RankedGame = keyof typeof boards;
export function hasBoard(game: string): game is RankedGame {
  return Object.hasOwn(boards, game);
}

export interface Entry {
  id: string;
  place: number;
  nickname: string;
  score: number;
  mine: boolean;
}
export interface Ticket {
  roundId: string;
  seed: number;
}
export interface RankingPort {
  list(game: RankedGame, signal: AbortSignal): Promise<Entry[]>;
  start(game: RankedGame, signal: AbortSignal): Promise<Ticket>;
  finish(game: RankedGame, roundId: string, moves: string, signal: AbortSignal): Promise<number>;
}

// Both judges advance the same unsigned 32-bit stream from the server's seed.
export function roundRandom(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
