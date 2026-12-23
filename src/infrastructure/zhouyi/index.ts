import { isZhouyiSave, type ZhouyiStorage } from '@/domain/zhouyi';

const key = 'fish-island:zhouyi';

export function createZhouyiStorage(
  getStorage: () => Pick<Storage, 'getItem' | 'setItem'>,
): ZhouyiStorage {
  return {
    load() {
      const raw = getStorage().getItem(key);
      if (!raw) return null;
      const saved: unknown = JSON.parse(raw);
      return isZhouyiSave(saved) ? { index: saved.index } : null;
    },
    save(value) {
      getStorage().setItem(key, JSON.stringify(value));
    },
  };
}
