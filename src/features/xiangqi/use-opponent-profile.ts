import { useEffect, useState } from 'react';
import type { UserCardPort } from '@/domain/account-tools';
import type { XiangqiPlayer } from '@/domain/xiangqi';

export function useOpponentProfile(profiles: Pick<UserCardPort, 'userCard'>, id: string) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    id: string;
    attempt: number;
    player: XiangqiPlayer | null;
  }>();

  useEffect(() => {
    if (!id) return;
    const request = new AbortController();
    void profiles
      .userCard(id, request.signal)
      .then((value) => {
        if (request.signal.aborted) return;
        const player = value?.id === id ? { name: value.name, avatar: value.avatar } : null;
        setResult({ id, attempt, player });
      })
      .catch(() => {
        if (!request.signal.aborted) setResult({ id, attempt, player: null });
      });
    return () => request.abort();
  }, [attempt, id, profiles]);

  const current = result?.id === id && result.attempt === attempt ? result : undefined;
  return {
    player: current?.player,
    loading: !!id && !current,
    failed: !!id && current?.player === null,
    retry: () => setAttempt((value) => value + 1),
  };
}
