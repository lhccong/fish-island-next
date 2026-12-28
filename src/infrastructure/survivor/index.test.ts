import { expect, it } from 'vitest';
import { start, emptyRecords, waveDuration, perkIds, growthIds } from '@/domain/survivor';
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
  expect(storage.load()).toEqual({ ...emptyRecords(), run: null });
  storage.save({ ...emptyRecords(), run, best: 15 });
  expect(storage.load()).toEqual({ ...emptyRecords(), best: 15, run: { ...run, phase: 'paused' } });
  expect(run.phase).toBe('running');
  const legacy: Record<string, unknown> = { ...run, phase: 'paused', tick: 10 };
  for (const key of ['stage', 'mode', 'growth', 'round', 'roundStart']) delete legacy[key];
  raw = JSON.stringify({ best: 15, run: legacy });
  expect(storage.load().run).toMatchObject({ mode: 'campaign', stage: 1, tick: 10 });
  raw = JSON.stringify({
    best: 15,
    run: { ...legacy, phase: 'won', tick: 9 * waveDuration + 100 },
  });
  expect(storage.load().cleared).toBe(1);
  const endless = start('spark', 'endless');
  endless.round = 2;
  endless.roundStart = 20 * waveDuration;
  endless.tick = 29 * waveDuration + 1;
  endless.enemies = [{ kind: 'boss', hp: 16000, max: 18000, x: 100, y: 100, slow: 0 }];
  endless.equipped = perkIds.slice(0, -2);
  endless.choices = [...growthIds];
  endless.hp = 70;
  endless.rerolls = 4;
  endless.invulnerable = 45;
  endless.growth.sharpen = 4;
  endless.phase = 'draft';
  storage.save({ ...emptyRecords(), run: endless });
  expect(storage.load().run).toEqual(endless);

  for (const patch of [
    { enemies: [{}] },
    { mode: 'other' },
    { stage: 2 },
    { stage: 51 },
    { roundStart: 5 },
    { mode: 'endless', phase: 'won' },
    { growth: { sharpen: -1 } },
    { equipped: ['heal', 'heal'] },
    { x: -1 },
    { hero: 'unknown' },
    { phase: 'draft', choices: [] },
  ]) {
    raw = JSON.stringify({ best: 15, run: { ...run, phase: 'paused', ...patch } });
    expect(() => storage.load()).toThrow();
  }
});
