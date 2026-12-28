import {
  heroIds,
  stageCount,
  canPlay,
  emptyRecords,
  growthIds,
  growthPhase,
  wavesPerRound,
  perkIds,
  maxHp,
  waveDuration,
  width,
  height,
  type StoragePort,
  type Run,
  type Enemy,
  type Save,
} from '@/domain/survivor';
const key = 'fish-island:survivor:v1';
const integer = (v: unknown, max = Number.MAX_SAFE_INTEGER): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= max;
const coordinate = (n: unknown, limit: number) => typeof n === 'number' && n >= 0 && n <= limit;
function validEnemy(e: Enemy) {
  return (
    e &&
    ['jelly', 'shark', 'crab', 'boss'].includes(e.kind) &&
    integer(e.hp) &&
    integer(e.max) &&
    e.max > 0 &&
    e.hp <= e.max &&
    integer(e.slow, 60) &&
    coordinate(e.x, width) &&
    coordinate(e.y, height)
  );
}
function validRun(value: unknown): value is Run {
  if (!value || typeof value !== 'object') return false;
  const r = value as Run;
  if (
    !heroIds.includes(r.hero) ||
    !integer(r.tick) ||
    !integer(r.round) ||
    !integer(r.roundStart, r.tick) ||
    !integer(r.stage, stageCount) ||
    r.stage < 1 ||
    (r.mode !== 'campaign' && r.mode !== 'endless') ||
    (r.mode === 'campaign' && (r.round !== 0 || r.roundStart !== 0)) ||
    (r.mode === 'endless' &&
      (r.stage !== 1 ||
        r.phase === 'won' ||
        r.roundStart < r.round * (wavesPerRound - 1) * waveDuration ||
        (!r.round && r.roundStart !== 0))) ||
    !r.growth ||
    !growthIds.every((id) => integer(r.growth[id])) ||
    !['paused', 'lost', 'draft', 'won'].includes(r.phase) ||
    !Array.isArray(r.equipped) ||
    !Array.isArray(r.choices)
  )
    return false;
  const ids = [...r.equipped, ...r.choices];
  const choices: readonly string[] = growthPhase(r) ? growthIds : perkIds;
  if (
    r.equipped.length > perkIds.length - 2 ||
    !r.equipped.every((id) => perkIds.includes(id)) ||
    !r.choices.every((id) => choices.includes(id)) ||
    (!growthPhase(r) && growthIds.some((id) => r.growth[id] > 0)) ||
    new Set(ids).size !== ids.length ||
    r.choices.length !== (r.phase === 'draft' ? 3 : 0)
  )
    return false;
  if (!Array.isArray(r.enemies) || r.enemies.length > 92 || !r.enemies.every(validEnemy))
    return false;
  const bosses = r.enemies.filter((e) => e.kind === 'boss').length;
  return (
    bosses ===
      (r.tick - r.roundStart > (wavesPerRound - 1) * waveDuration && r.phase !== 'won' ? 1 : 0) &&
    (r.phase !== 'won' || r.tick > (wavesPerRound - 1) * waveDuration) &&
    integer(r.hp, maxHp(r)) &&
    (r.hp === 0) === (r.phase === 'lost') &&
    integer(r.kills) &&
    integer(r.xp) &&
    integer(r.cooldown, 15) &&
    integer(r.invulnerable, r.equipped.includes('phase') ? 45 : 22) &&
    integer(r.rerolls, r.equipped.includes('redraw') ? 4 : 2) &&
    typeof r.revived === 'boolean' &&
    coordinate(r.x, width) &&
    coordinate(r.y, height)
  );
}
export function createSurvivorStorage(
  storage: () => Pick<Storage, 'getItem' | 'setItem'>,
): StoragePort {
  return {
    load() {
      const raw = storage().getItem(key);
      if (raw === null) return { ...emptyRecords(), run: null };
      const value: unknown = JSON.parse(raw);
      if (
        !value ||
        typeof value !== 'object' ||
        !('best' in value) ||
        !integer(value.best) ||
        !('run' in value)
      )
        throw new Error('无效的幸存者存档');
      const legacy =
        !('cleared' in value) && !('endlessKills' in value) && !('endlessWave' in value);
      let run = value.run;
      if (legacy && run && typeof run === 'object' && !('mode' in run)) {
        run = {
          ...run,
          mode: 'campaign',
          stage: 1,
          round: 0,
          roundStart: 0,
          growth: { sharpen: 0, vitality: 0, replenish: 0 },
        };
      }
      if (run !== null && !validRun(run)) throw new Error('无效的幸存者对局');
      const cleared = 'cleared' in value ? value.cleared : legacy && run?.phase === 'won' ? 1 : 0;
      const endlessWave = 'endlessWave' in value ? value.endlessWave : 0;
      const endlessKills = 'endlessKills' in value ? value.endlessKills : 0;
      if (
        !integer(cleared, stageCount) ||
        !integer(endlessWave) ||
        !integer(endlessKills) ||
        (run?.mode === 'campaign' &&
          (!canPlay(run.stage, cleared) || (run.phase === 'won' && run.stage > cleared)))
      )
        throw new Error('无效的幸存者进度');
      return { best: value.best, run, cleared, endlessWave, endlessKills };
    },
    save({ run, ...records }: Save) {
      storage().setItem(
        key,
        JSON.stringify({
          ...records,
          run: run?.phase === 'running' ? { ...run, phase: 'paused' } : run,
        }),
      );
    },
  };
}
