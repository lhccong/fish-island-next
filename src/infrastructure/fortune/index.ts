import { isFortuneSave, type FortuneStorage } from '@/domain/fortune';

const key = 'fish-island:fortune';

export function createFortuneStorage(
  getStorage: () => Pick<Storage, 'getItem' | 'setItem'>,
): FortuneStorage {
  return {
    load() {
      const raw = getStorage().getItem(key);
      if (!raw) return null;
      const saved: unknown = JSON.parse(raw);
      return isFortuneSave(saved) ? { day: saved.day, index: saved.index } : null;
    },
    save(value) {
      getStorage().setItem(key, JSON.stringify(value));
    },
  };
}
