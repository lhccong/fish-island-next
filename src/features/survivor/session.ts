import { createStore } from 'zustand/vanilla';
import {
  choose,
  reroll,
  start,
  step,
  wave,
  maxHp,
  threshold,
  power,
  type Perk,
  type Point,
  type Hero,
  type StoragePort,
  type Run,
} from '@/domain/survivor';

function snapshot(r: Run | null) {
  if (!r) return null;
  const boss = r.enemies.find((e) => e.kind === 'boss');
  return {
    phase: r.phase,
    pilotY: r.y,
    hero: r.hero,
    hp: r.hp,
    max: maxHp(r),
    wave: wave(r),
    kills: r.kills,
    tick: r.tick,
    power: power(r),
    xp: r.xp,
    goal: threshold(r),
    choices: r.choices,
    equipped: [...r.equipped],
    rerolls: r.rerolls,
    boss: boss ? boss.hp / boss.max : null,
    revived: r.revived,
  };
}
export type Hud = NonNullable<ReturnType<typeof snapshot>>;
type Issue = 'read' | 'write' | null;
export function createSurvivorSession(storage: StoragePort) {
  let run: Run | null = null;
  let best = 0;
  let error: Issue = null;
  function load() {
    try {
      const data = storage.load();
      best = data.best;
      run = data.run;
      error = null;
    } catch {
      error = 'read';
    }
  }
  load();
  const state = () => ({ hud: snapshot(run), best, error });
  const store = createStore(state);
  function commit() {
    best = Math.max(best, run?.kills ?? 0);
    try {
      storage.save({ best, run });
      error = null;
    } catch {
      error = 'write';
    }
    store.setState(state());
  }
  return {
    store,
    current: () => run,
    start(hero: Hero) {
      run = start(hero);
      commit();
    },
    retry() {
      if (error === 'read') {
        load();
        store.setState(state());
      } else commit();
    },
    home() {
      run = null;
      commit();
    },
    choose(id: Perk) {
      if (run) {
        choose(run, id);
        commit();
      }
    },
    reroll() {
      if (run) {
        reroll(run, Math.random);
        commit();
      }
    },
    pause() {
      if (run?.phase === 'running') {
        run.phase = 'paused';
        commit();
      }
    },
    resume() {
      if (run?.phase === 'paused') {
        run.phase = 'running';
        store.setState(state());
      }
    },
    tick(input: Point | null) {
      if (run?.phase !== 'running') return [];
      const before = wave(run);
      const effects = step(run, input, Math.random);
      if (run.phase !== 'running' || wave(run) !== before) commit();
      else if (run.tick % 5 === 0) store.setState(state());
      return effects;
    },
  };
}
export type SurvivorSession = ReturnType<typeof createSurvivorSession>;
