import {
  heroIds,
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
    integer(e.hp, 10000) &&
    integer(e.max, 10000) &&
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
    !['paused', 'lost', 'draft', 'won'].includes(r.phase) ||
    !Array.isArray(r.equipped) ||
    !Array.isArray(r.choices)
  )
    return false;
  const ids = [...r.equipped, ...r.choices];
  if (
    !ids.every((id) => perkIds.includes(id)) ||
    new Set(ids).size !== ids.length ||
    r.choices.length !== (r.phase === 'draft' ? 3 : 0)
  )
    return false;
  if (!Array.isArray(r.enemies) || r.enemies.length > 92 || !r.enemies.every(validEnemy))
    return false;
  const bosses = r.enemies.filter((e) => e.kind === 'boss').length;
  return (
    bosses === (r.tick > 9 * waveDuration && r.phase !== 'won' ? 1 : 0) &&
    integer(r.tick) &&
    integer(r.hp, maxHp(r)) &&
    (r.hp === 0) === (r.phase === 'lost') &&
    integer(r.kills) &&
    integer(r.xp) &&
    integer(r.cooldown, 15) &&
    integer(r.invulnerable, 22) &&
    integer(r.rerolls, 2) &&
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
      if (raw === null) return { best: 0, run: null };
      const value: unknown = JSON.parse(raw);
      if (
        !value ||
        typeof value !== 'object' ||
        !('best' in value) ||
        !integer(value.best) ||
        !('run' in value) ||
        !(value.run === null || validRun(value.run))
      )
        throw new Error('无效的幸存者存档');
      return { best: value.best, run: value.run };
    },
    save({ best, run }: Save) {
      storage().setItem(
        key,
        JSON.stringify({ best, run: run?.phase === 'running' ? { ...run, phase: 'paused' } : run }),
      );
    },
  };
}
