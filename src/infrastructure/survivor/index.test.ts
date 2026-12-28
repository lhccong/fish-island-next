import { expect, it } from 'vitest';
import { start } from '@/domain/survivor';
import { createSurvivorStorage } from './index';

it('刷新恢复暂停局并拒绝损坏的敌人、重复强化和非法坐标', () => {
  let raw: string | null = null;
  const storage = createSurvivorStorage(() => ({
    getItem: () => raw,
    setItem: (_: string, data: string) => {
      raw = data;
    },
  }));
  const run = start('coral');
  expect(storage.load()).toEqual({ best: 0, run: null });
  storage.save({ run, best: 15 });
  expect(storage.load()).toEqual({ best: 15, run: { ...run, phase: 'paused' } });
  expect(run.phase).toBe('running');
  for (const patch of [
    { enemies: [{}] },
    { equipped: ['heal', 'heal'] },
    { x: -1 },
    { hero: 'unknown' },
    { phase: 'draft', choices: [] },
  ]) {
    raw = JSON.stringify({ best: 15, run: { ...run, phase: 'paused', ...patch } });
    expect(() => storage.load()).toThrow();
  }
});
