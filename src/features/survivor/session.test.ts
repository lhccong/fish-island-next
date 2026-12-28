import { expect, it } from 'vitest';
import { emptyRecords, waveDuration, type Save } from '@/domain/survivor';
import { createSurvivorSession } from './session';
it('逐关解锁并限制跳关，重玩不回退，最终关不生成第 51 关', () => {
  let save: Save = { ...emptyRecords(), run: null };
  const session = createSurvivorSession({
    load: () => save,
    save: (s) => {
      save = s;
    },
  });
  session.select({ stage: 50 });
  session.start();
  for (let stage = 1; stage <= 50; stage++) {
    const r = session.current()!;
    expect(r.stage).toBe(stage);
    expect(r.tick).toBe(0);
    r.tick = 9 * waveDuration + 1;
    r.enemies = [{ kind: 'boss', hp: 1, max: 4000, slow: 0, x: r.x + 75, y: r.y }];
    session.tick(null);
    expect(save.cleared).toBe(stage);
    session.next();
  }
  expect(session.current()?.phase).toBe('won');
  session.home();
  session.select({ stage: 1 });
  session.start();
  expect(session.current()?.stage).toBe(1);
  expect(save.cleared).toBe(50);
});
it('无尽纪录与关卡纪录独立，暂停后保留无尽轮次和强化', () => {
  let save: Save = { ...emptyRecords(), best: 13, cleared: 9, run: null };
  const port = {
    load: () => save,
    save: (s: Save) => {
      save = s;
    },
  };
  const session = createSurvivorSession(port);
  session.select({ mode: 'endless' });
  session.start();
  const r = session.current()!;
  r.tick = 9 * waveDuration + 1;
  r.equipped = ['drain'];
  r.kills = 187;
  r.enemies = [{ kind: 'boss', hp: 1, max: 4000, slow: 0, x: r.x + 75, y: r.y }];
  session.tick(null);
  session.pause();
  expect(save).toMatchObject({ cleared: 9, best: 13, endlessWave: 11, endlessKills: 188 });
  const restored = createSurvivorSession(port);
  expect(restored.store.getState().hud).toMatchObject({
    mode: 'endless',
    phase: 'paused',
    wave: 11,
    equipped: ['drain'],
  });
  restored.home();
  restored.select({ mode: 'campaign' });
  restored.start();
  expect(restored.current()?.stage).toBe(10);
});
