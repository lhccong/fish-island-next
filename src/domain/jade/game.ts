import {
  brush,
  minBrush,
  maxBrush,
  createFace,
  lotCount,
  makeStone,
  maskBytes,
  type Point,
} from './stone';
import { appraise, grind } from './grind';

export type Deal = {
  seed: number;
  index: number;
  price: number;
  income: number;
  full: number;
  early: boolean;
};
export type Game = {
  seed: number;
  index: number;
  cash: number;
  mask: Uint8Array;
  radius: number;
  passed: number;
  stage: 'market' | 'owned';
  deals: Deal[];
};
export type JadeStorage = { read: () => Game | null; write: (game: Game) => void };

export function start(seed: number): Game {
  return {
    seed,
    index: 0,
    cash: 100000,
    radius: brush,
    passed: 0,
    mask: new Uint8Array(maskBytes),
    stage: 'market',
    deals: [],
  };
}
export function bankrupt(game: Game) {
  return game.stage === 'market' && game.cash < makeStone(game.seed, 1).price;
}
export type Move =
  | { type: 'select'; index: number }
  | { type: 'refresh' | 'sell' | 'restart'; seed: number }
  | { type: 'grind'; from: Point; to: Point }
  | { type: 'resize'; radius: number }
  | { type: 'continue' }
  | { type: 'buy' };

export function play(game: Game, move: Move, cached?: ReturnType<typeof createFace>): Game {
  const { stage, cash, seed, index } = game;
  const stone = makeStone(seed, index);
  if (bankrupt(game)) return move.type === 'restart' ? start(move.seed) : game;
  switch (move.type) {
    case 'select':
      if (
        stage === 'market' &&
        Number.isInteger(move.index) &&
        move.index >= 0 &&
        move.index < lotCount
      )
        return { ...game, index: move.index };
      break;
    case 'refresh':
      if (stage === 'market') return { ...game, seed: move.seed };
      break;

    case 'buy':
      if (stage === 'market' && cash >= stone.price)
        return { ...game, cash: cash - stone.price, stage: 'owned' };
      break;
    case 'resize':
      if (
        stage === 'owned' &&
        Number.isInteger(move.radius) &&
        move.radius >= minBrush &&
        move.radius <= maxBrush
      )
        return { ...game, radius: move.radius };
      break;
    case 'continue':
    case 'grind':
    case 'sell': {
      if (stage !== 'owned') return game;
      const face = cached ?? createFace(stone);
      const { offer, full, done, limit } = appraise(face, game.mask, game.passed);
      if (move.type === 'continue')
        return offer === null ? game : { ...game, passed: game.passed + 1 };
      if (move.type === 'grind') {
        if (done || offer !== null) return game;
        const mask = grind(face, game.mask, move.from, move.to, game.radius, limit);
        return mask === game.mask ? game : { ...game, mask };
      }
      const income = done ? full : offer;
      if (income === null) return game;
      const deal = { seed, index, price: stone.price, income, full, early: !done };
      return {
        ...start(move.seed),
        cash: cash + income,
        radius: game.radius,
        deals: [deal, ...game.deals.slice(0, 4)],
      };
    }
  }
  return game;
}
