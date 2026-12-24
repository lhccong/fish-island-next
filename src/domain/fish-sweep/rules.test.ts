import { describe, expect, it } from 'vitest';
import { columns, neighbors, waters } from './board';
import { blankRound, outcome, play, type Round } from './rules';

const scan = (round: Round, i: number) => play(round, waters[0], i, 'scan', 100, () => 0);
const mark = (round: Round, i: number) => play(round, waters[0], i, 'mark', 100, () => 0);
const started: Round = {
  ...blankRound(),
  fish: [1, 14, 21, 22, 27, 36, 40],
  opened: [0],
  started: 10,
};

describe('扫鱼', () => {
  it('不跨行计算海域边缘', () => {
    expect(neighbors(0, 7)).toEqual([1, 7, 8]);
    expect(neighbors(13, 7)).toEqual([5, 6, 12, 19, 20]);
    expect(neighbors(62, 9)).toEqual([54, 55, 61]);
  });

  it.each(waters)('$name 每个首探点周围安全，鱼数精确且互不重叠', (water) => {
    for (let i = 0; i < columns * water.rows; ++i) {
      const round = play(blankRound(), water, i, 'scan', 1, () => 0.47);
      expect(new Set(round.fish).size).toBe(water.fish);
      for (const n of [i, ...neighbors(i, water.rows)]) {
        expect(round.fish).not.toContain(n);
        expect(round.opened).toContain(n);
      }
    }
  });

  it('首探前可放置和收回浮标，自动连开避开浮标', () => {
    const marked = mark(blankRound(), 48);
    expect(marked.started).toBeNull();
    expect(scan(marked, 48)).toBe(marked);
    expect(mark(marked, 48)).toEqual(blankRound());
    const round = scan(marked, 40);
    expect(round.opened).not.toContain(48);
    expect(round.opened.length).toBe(41);
    expect(outcome(round)).toBe('playing');
    const won = scan(mark(round, 48), 48);
    expect(outcome(won)).toBe('won');
    expect(won.buoys).toEqual(won.fish);
    expect(scan(won, 1)).toBe(won);
  });

  it('浮标有上限，不在已探查格放置', () => {
    const full = [1, 2, 3, 4, 5, 6, 7].reduce(mark, started);
    expect(mark(full, 8)).toBe(full);
    expect(mark(started, 0)).toBe(started);
  });

  it('标齐后才快速探查，误标会惊动小鱼并停止操作', () => {
    expect(scan(started, 0)).toBe(started);
    const opened = scan(mark(started, 1), 0);
    expect(opened.opened).toEqual(expect.arrayContaining([0, 7, 8]));
    expect(outcome(opened)).toBe('playing');
    const lost = scan(mark(started, 7), 0);
    expect(outcome(lost)).toBe('lost');
    expect(lost.ended).toBe(100);
    expect(mark(lost, 7)).toBe(lost);
    expect(scan(lost, 48)).toBe(lost);
  });
});
