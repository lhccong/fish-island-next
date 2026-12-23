import { hexagramCount } from './hexagrams';
import type { ZhouyiSave, ZhouyiStorage } from './storage';

export { hexagramCount, hexagramLines, readHexagram } from './hexagrams';
export type { Hexagram } from './hexagrams';
export type { ZhouyiSave, ZhouyiStorage } from './storage';

export function isZhouyiSave(value: unknown): value is ZhouyiSave {
  return (
    !!value &&
    typeof value === 'object' &&
    'index' in value &&
    typeof value.index === 'number' &&
    Number.isInteger(value.index) &&
    value.index >= 0 &&
    value.index < hexagramCount
  );
}

export function drawHexagram(random: () => number = Math.random): ZhouyiSave {
  return { index: Math.min(hexagramCount - 1, Math.max(0, Math.floor(random() * hexagramCount))) };
}

export function createZhouyiSession(storage: ZhouyiStorage, random = Math.random) {
  const listeners = new Set<() => void>();
  let current: { result: ZhouyiSave | null; error: 'load' | 'save' | null } = {
    result: null,
    error: null,
  };

  try {
    const saved = storage.load();
    current = { result: saved && isZhouyiSave(saved) ? saved : null, error: null };
  } catch {
    current = { result: null, error: 'load' };
  }

  function publish(next: typeof current) {
    current = next;
    listeners.forEach((listener) => listener());
  }

  function save(result: ZhouyiSave) {
    try {
      storage.save(result);
      publish({ result, error: null });
    } catch {
      publish({ result, error: 'save' });
    }
  }

  return {
    getSnapshot: () => current,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    reveal() {
      save(drawHexagram(random));
    },
    retry() {
      if (current.error === 'load') {
        try {
          const saved = storage.load();
          publish({ result: saved && isZhouyiSave(saved) ? saved : null, error: null });
        } catch {
          publish({ result: null, error: 'load' });
        }
      } else if (current.error === 'save' && current.result) {
        save(current.result);
      }
    },
  };
}
