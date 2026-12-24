import { expect, it } from 'vitest';
import { canSolve, columns, fallbackLayout, neighbors, waters, type Water } from './board';
import { blankRound, outcome, play, type Round } from './rules';

// Replay as a player: read numbers on open cells, then use flags and quick scans.
function finish(water: Water, initial: Round) {
  let round = initial;
  while (outcome(round) === 'playing') {
    const before = round;
    for (const cell of before.opened) {
      const around = neighbors(cell, water.rows);
      const number = around.filter((i) => round.fish.includes(i)).length;
      const hidden = around.filter((i) => !round.opened.includes(i));
      if (hidden.length === number) {
        for (const i of hidden) {
          if (!round.buoys.includes(i))
            round = play(round, water, i, 'mark', 2, Math.random, 'noGuess');
        }
      } else if (hidden.filter((i) => round.buoys.includes(i)).length === number) {
        round = play(round, water, cell, 'scan', 2, Math.random, 'noGuess');
      }
    }
    if (round === before) break;
  }
  return outcome(round);
}

it.each(waters)('$name 的每个首探点都能只按数字通关，包括备用布局', (water) => {
  let seed = 42;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const size = water.rows * columns;
  for (let first = 0; first < size; first++) {
    const fish = fallbackLayout(water, first);
    const pool = Array.from({ length: size }, (_, i) => i).filter(
      (i) => i !== first && !neighbors(first, water.rows).includes(i),
    );
    const draws = fish.map((i) => {
      const index = pool.indexOf(i);
      expect(index).toBeGreaterThanOrEqual(0);
      const value = (index + 0.5) / pool.length;
      pool.splice(index, 1);
      return value;
    });
    for (const draw of [random, () => draws.shift()!]) {
      const round = play(blankRound(), water, first, 'scan', 1, draw, 'noGuess');
      expect(new Set(round.fish).size).toBe(water.fish);
      expect(round.opened).toEqual(
        expect.arrayContaining([first, ...neighbors(first, water.rows)]),
      );
      if (draw !== random) expect(round.fish).toEqual(fish);
      expect(finish(water, round)).toBe('won');
    }
  }
});

it('无猜首探前不能放浮标，连续卡局使用备用盘，误探仍会失败', () => {
  const water = waters[0];
  const empty = blankRound();
  const random = () => 0.47;
  expect(play(empty, water, 0, 'mark', 1, random, 'noGuess')).toBe(empty);
  const classic = play(empty, water, 0, 'scan', 1, random);
  expect(canSolve(water, 0, classic.fish)).toBe(false);
  const round = play(empty, water, 0, 'scan', 1, random, 'noGuess');
  expect(round.fish).toEqual(fallbackLayout(water, 0));
  expect(outcome(play(round, water, round.fish[0]!, 'scan', 2, random, 'noGuess'))).toBe('lost');
});
