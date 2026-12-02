import { useEffect, useState } from 'react';
import type { ForumPort, ForumRegionCount, ForumCategory } from '@/domain/forum';

export function useForumRegions(
  service: ForumPort,
  revision: number,
  enabled: boolean,
  category?: ForumCategory,
) {
  const [attempt, setAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState<{
    category: ForumCategory | undefined;
    result: RegionResult;
  }>({ category, result: { status: 'loading' } });
  const result = snapshot.category === category ? snapshot.result : { status: 'loading' as const };
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void service.regions(controller.signal, category).then(
      (items) => {
        if (!controller.signal.aborted)
          setSnapshot({ category, result: { status: 'ready', items } });
      },
      () => {
        if (!controller.signal.aborted) setSnapshot({ category, result: { status: 'error' } });
      },
    );
    return () => controller.abort();
  }, [service, revision, attempt, enabled, category]);
  return {
    result,
    retry: () => {
      setSnapshot({ category, result: { status: 'loading' } });
      setAttempt((value) => value + 1);
    },
  };
}

type RegionResult =
  { status: 'loading' | 'error' } | { status: 'ready'; items: ForumRegionCount[] };
