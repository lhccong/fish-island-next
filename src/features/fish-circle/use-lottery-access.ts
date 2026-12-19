import { useEffect, useState } from 'react';
import type { FishCirclePort } from '@/domain/fish-circle';

export interface LotteryAccess {
  status: 'allowed' | 'hidden' | 'loading' | 'error';
  retry: () => void;
}

export function useLotteryAccess(service: FishCirclePort, admin: boolean): LotteryAccess {
  const [status, setStatus] = useState<LotteryAccess['status']>(admin ? 'allowed' : 'loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (admin) return;
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(async () => {
      if (signal.aborted) return;
      try {
        const permanent = await service.isPermanentVip(signal);
        if (!signal.aborted) setStatus(permanent ? 'allowed' : 'hidden');
      } catch {
        if (!signal.aborted) setStatus('error');
      }
    });
    return () => controller.abort();
  }, [admin, service, attempt]);
  return {
    status,
    retry() {
      setStatus('loading');
      setAttempt((number) => number + 1);
    },
  };
}
