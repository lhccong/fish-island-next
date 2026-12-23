import { useMemo } from 'react';
import { useAuth } from '@/features/auth';
import { TownGameView } from '@/features/town';
import { createTownMock } from '@/infrastructure/town';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { Button } from '@/shared/ui/Button';
export function TownGame() {
  const { session, restore } = useAuth();
  const account = session.status === 'authenticated' ? String(session.user.id) : undefined;
  const service = useMemo(() => createTownMock(() => window.localStorage, account), [account]);
  if (session.status === 'checking') return <LoadingIndicator>正在恢复登录状态…</LoadingIndicator>;
  if (session.status === 'error')
    return (
      <div role="alert">
        {session.message}
        <Button onClick={() => void restore()}>重试恢复登录</Button>
      </div>
    );
  return (
    <TownGameView
      key={account === undefined ? 'guest' : 'user:' + account}
      service={service}
      guest={account === undefined}
    />
  );
}
