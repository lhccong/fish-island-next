import { useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { accountTools } from '@/app/config/account-tools';
import { authController } from '@/app/config/auth';
import { chatRealtime } from '@/app/config/chat';
import { publicGameChat } from '@/app/config/public-game-chat';
import { xiangqiRealtime } from '@/app/config/xiangqi-realtime';
import { useAuth } from '@/features/auth';
import { GameInvitation } from '@/features/chat';
import { PublicGameChat } from '@/features/gomoku';
import {
  createLocalSession,
  createOnlineSession,
  OnlineChess,
  XiangqiWorkspace,
} from '@/features/xiangqi';
import { createXiangqiStorage } from '@/infrastructure/xiangqi';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';

const local = createLocalSession(createXiangqiStorage(() => window.localStorage));
const online = createOnlineSession(xiangqiRealtime.port);

function syncAccount() {
  const { session } = authController.store.getState();
  online.account(session.status === 'authenticated' ? session.user.id : '');
}
syncAccount();
const unsubscribe = authController.store.subscribe(syncAccount);
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    unsubscribe();
    local.dispose();
    online.dispose();
  });

async function invite(roomId: string, signal: AbortSignal) {
  await publicGameChat.send(`[invite/chineseChess]${roomId}[/invite]`, signal);
}

const renderInvitation = (roomId: string) => <GameInvitation game="chineseChess" roomId={roomId} />;

function copyWatchLink(roomId: string) {
  const path = new URL('/game/chineseChess', window.location.origin);
  path.search = new URLSearchParams({ roomId, mode: 'spectator' }).toString();
  return navigator.clipboard.writeText(path.href);
}

export function XiangqiGame() {
  const { session, restore } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const onPage = location.pathname.toLowerCase() === '/game/chinesechess';
  const initialRoom = onPage ? (params.get('roomId') ?? '') : '';
  const mode = params.get('mode');
  const openOnline = !!initialRoom || (onPage && (mode === 'online' || mode === 'spectator'));
  const handled = useCallback(() => {
    setParams({ mode: 'online' }, { replace: true });
  }, [setParams]);

  let onlineContent;
  if (session.status === 'checking') {
    onlineContent = <LoadingIndicator>正在恢复登录状态…</LoadingIndicator>;
  } else if (session.status === 'error') {
    onlineContent = (
      <div role="alert">
        <p>{session.message}</p>
        <Button onClick={() => void restore()}>重试恢复登录</Button>
      </div>
    );
  } else if (session.status !== 'authenticated') {
    onlineContent = (
      <Button
        onClick={() => void navigate('/user/login', { state: { backgroundLocation: location } })}
      >
        登录后联机
      </Button>
    );
  } else {
    onlineContent = (
      <OnlineChess
        key={session.user.id}
        session={online}
        user={session.user}
        profiles={accountTools}
        initialRoom={initialRoom}
        initialIntent={mode === 'spectator' ? 'watch' : mode === 'join' ? 'join' : 'enter'}
        onHandled={handled}
        onInvite={invite}
        onReconnect={chatRealtime.retry}
        onCopyWatch={copyWatchLink}
        publicChat={
          <PublicGameChat
            game="chineseChess"
            port={publicGameChat}
            renderInvitation={renderInvitation}
          />
        }
      />
    );
  }
  return (
    <XiangqiWorkspace
      local={local}
      online={online}
      openOnline={openOnline}
      onlineContent={onlineContent}
      onLocal={() => setParams({}, { replace: true })}
    />
  );
}
