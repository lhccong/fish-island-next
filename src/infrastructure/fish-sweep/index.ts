import {
  columns,
  waters,
  type FishSweepStorage,
  type Round,
  type Save,
  type Water,
} from '@/domain/fish-sweep';

const key = 'fish-island:fish-sweep:v1';

function validRound(value: unknown, water: Water): value is Round {
  if (!value || typeof value !== 'object') return false;
  const { fish, buoys, opened, started, ended } = value as Partial<Round>;
  const size = water.rows * columns;
  const positions = (items: unknown): items is number[] =>
    Array.isArray(items) &&
    items.length <= size &&
    new Set(items).size === items.length &&
    items.every((i) => Number.isInteger(i) && i >= 0 && i < size);
  if (!positions(fish) || !positions(buoys) || !positions(opened)) return false;
  if (buoys.length > water.fish || buoys.some((i) => opened.includes(i))) return false;
  if (started === null) return !fish.length && !opened.length && ended === null;
  if (
    typeof started !== 'number' ||
    !Number.isSafeInteger(started) ||
    started < 0 ||
    fish.length !== water.fish ||
    !opened.length
  )
    return false;
  const hits = opened.filter((i) => fish.includes(i)).length;
  if (hits > 1 || opened.length - hits > size - water.fish) return false;
  if (!hits && opened.length < size - water.fish) return ended === null;
  return typeof ended === 'number' && Number.isSafeInteger(ended) && ended >= started;
}

export function createFishSweepStorage(
  storage: () => Pick<Storage, 'getItem' | 'setItem'>,
): FishSweepStorage {
  return {
    load() {
      const raw = storage().getItem(key);
      if (raw === null) return null;
      const data: unknown = JSON.parse(raw);
      if (data && typeof data === 'object' && 'selected' in data && 'rounds' in data) {
        const rounds = data.rounds;
        if (
          waters.some((w) => w.id === data.selected) &&
          rounds &&
          typeof rounds === 'object' &&
          waters.every((w) => validRound(Reflect.get(rounds, w.id), w))
        )
          return data as Save;
      }
      throw new Error('无效的扫鱼存档');
    },
    save(value) {
      storage().setItem(key, JSON.stringify(value));
    },
  };
}
