import { dayKey, drawFortune, type FortuneSave, type FortuneStorage } from '@/domain/fortune';

interface Snapshot {
  day: string;
  result: FortuneSave | null;
  error: 'load' | 'save' | null;
}

export function createFortuneSession(
  storage: FortuneStorage,
  now = () => new Date(),
  random = Math.random,
) {
  const listeners = new Set<() => void>();
  let last: FortuneSave | null = null;

  function load(day: string): Snapshot {
    try {
      last = storage.load();
      return { day, result: last?.day === day ? last : null, error: null };
    } catch {
      return { day, result: null, error: 'load' };
    }
  }
  let current = load(dayKey(now()));

  function publish(next: Snapshot) {
    current = next;
    listeners.forEach((listener) => listener());
  }

  function checkDay() {
    const day = dayKey(now());
    if (day !== current.day) publish(load(day));
  }

  function save(result: FortuneSave) {
    last = result;
    try {
      storage.save(result);
    } catch {
      publish({ day: result.day, result, error: 'save' });
      return;
    }
    publish({ day: result.day, result, error: null });
  }

  return {
    getSnapshot: () => current,
    subscribe(listener: () => void) {
      listeners.add(listener);
      checkDay();
      return () => {
        listeners.delete(listener);
      };
    },
    checkDay,
    reveal() {
      const day = dayKey(now());
      if (current.day === day && current.result) return;
      // 其他标签页可能已在页面打开后生成今日签。
      const latest = load(day);
      if (latest.result) publish(latest);
      else save(drawFortune(day, last, random));
    },
    retry() {
      const day = dayKey(now());
      if (day !== current.day || current.error === 'load') publish(load(day));
      else if (current.error === 'save' && current.result) save(current.result);
    },
  };
}

export type FortuneSession = ReturnType<typeof createFortuneSession>;
