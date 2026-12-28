import { createStore } from 'zustand/vanilla';
import {
  choose,
  canPlay,
  stageCount,
  emptyRecords,
  level,
  isBossWave,
  canReroll,
  waveDuration,
  type Mode,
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
    stage: r.stage,
    mode: r.mode,
    level: level(r),
    growth: { ...r.growth },
    bossWave: isBossWave(r),
    canReroll: canReroll(r),
    waveTick: (r.tick - r.roundStart) % waveDuration,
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
  let records = emptyRecords();
  let mode: Mode = 'campaign';
  let stage = 1;
  let hero: Hero = 'spark';
  let error: Issue = null;
  function load() {
    try {
      const { run: saved, ...book } = storage.load();
      records = book;
      run = saved;
      mode = run?.mode ?? 'campaign';
      stage = run?.mode === 'campaign' ? run.stage : Math.min(stageCount, records.cleared + 1);
      hero = run?.hero ?? 'spark';
      error = null;
    } catch {
      error = 'read';
    }
  }
  load();
  const state = () => ({ hud: snapshot(run), records, mode, stage, hero, error });
  const store = createStore(state);
  function commit() {
    if (run?.mode === 'campaign') {
      records = {
        ...records,
        best: Math.max(records.best, run.kills),
        cleared: run.phase === 'won' ? Math.max(records.cleared, run.stage) : records.cleared,
      };
    } else if (run) {
      records = {
        ...records,
        endlessWave: Math.max(records.endlessWave, wave(run)),
        endlessKills: Math.max(records.endlessKills, run.kills),
      };
    }
    try {
      storage.save({ ...records, run });
      error = null;
    } catch {
      error = 'write';
    }
    store.setState(state());
  }
  function begin() {
    if (mode === 'campaign' && !canPlay(stage, records.cleared)) return;
    run = start(hero, mode, stage);
    commit();
  }
  return {
    store,
    current: () => run,
    select(selection: { mode?: Mode; stage?: number; hero?: Hero }) {
      if (run) return;
      if (selection.stage !== undefined && canPlay(selection.stage, records.cleared))
        stage = selection.stage;
      mode = selection.mode ?? mode;
      hero = selection.hero ?? hero;
      store.setState(state());
    },
    start() {
      if (!run || run.phase === 'lost' || run.phase === 'won') begin();
    },
    next() {
      if (run?.phase !== 'won' || run.mode !== 'campaign' || run.stage >= stageCount) return;
      stage = run.stage + 1;
      begin();
    },
    retry() {
      if (error === 'read') {
        load();
        store.setState(state());
      } else commit();
    },
    home() {
      if (run?.phase === 'won') stage = Math.min(stageCount, run.stage + 1);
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
