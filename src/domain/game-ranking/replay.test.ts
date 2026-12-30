import { expect, it } from 'vitest';
import { moveRound, startRound } from '@/domain/merge-2048';
import { start, play, hint, outcome } from '@/domain/match-three';
import { hasBoard, roundRandom } from './index';

// These vectors are also replayed in the backend's ChallengeTest.
it.each([
  [1, 676, 'qrkl', 600],
  [-293811, 648, '458928010667bh23', 750],
] as const)('两端重放相同种子 %i', (seed, total, path, points) => {
  const random = roundRandom(seed);
  let round = startRound(random);
  for (let turn = 0; turn < 20; turn++) {
    for (const direction of ['up', 'right', 'left', 'down'] as const)
      round = moveRound(round, direction, random)!.round;
  }
  expect(round.score).toBe(total);
  const drops = roundRandom(seed);
  let game = start(1, 0, drops);
  let moves = '';
  while (outcome(game) === 'playing') {
    const { from, to } = hint(game.board)!;
    moves += from.toString(36) + to.toString(36);
    game = play(game, from, to, drops)!.game;
  }
  expect([moves, game.score]).toEqual([path, points]);
});

it('只给已接入重放的单机游戏提供排行榜', () => {
  for (const id of ['snake', 'huarong', '2048', 'matchThree']) expect(hasBoard(id)).toBe(true);
  for (const id of ['town', 'farm', 'scratch', 'landlords', 'constructor'])
    expect(hasBoard(id)).toBe(false);
});
