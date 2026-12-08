import { CircleAlert, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { UserCardPort } from '@/domain/account-tools';
import type { AuthUser } from '@/domain/auth';
import type { Variant } from '@/domain/xiangqi';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { OnlineLobby } from './OnlineLobby';
import { OnlineRoom } from './OnlineRoom';
import type { OnlineSession } from './online-session';
import styles from './Xiangqi.module.css';

export function OnlineChess({
  session,
  user,
  profiles,
  initialRoom,
  initialIntent,
  onHandled,
  onInvite,
  onReconnect,
  onCopyWatch,
  publicChat,
}: {
  session: OnlineSession;
  user: Pick<AuthUser, 'name' | 'avatarUrl'>;
  profiles: Pick<UserCardPort, 'userCard'>;
  initialRoom: string;
  initialIntent: 'watch' | 'join' | 'enter';
  onHandled: () => void;
  onInvite: (roomId: string, signal: AbortSignal) => Promise<void>;
  onReconnect: () => void;
  onCopyWatch: (roomId: string) => Promise<void>;
  publicChat: ReactNode;
}) {
  const { connected, error, room } = useSyncExternalStore(session.subscribe, session.snapshot);
  const [variant, setVariant] = useState<Variant>('normal');
  const [roomId, setRoomId] = useState(initialRoom);
  const entered = useRef('');
  useEffect(() => {
    const intent = `${initialIntent}:${initialRoom}`;
    if (!initialRoom || !connected || room.phase !== 'lobby' || entered.current === intent) return;
    entered.current = intent;
    if (initialIntent === 'watch') session.watch(initialRoom);
    else session.join(initialRoom, initialIntent === 'enter');
    onHandled();
  }, [connected, initialIntent, initialRoom, onHandled, room.phase, session]);

  return (
    <>
      {error && (
        <p role="alert" className={`${styles.onlineNotice} ${styles.onlineError}`}>
          <CircleAlert size={16} aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
      {initialRoom && 'roomId' in room && room.roomId !== initialRoom && (
        <p className={styles.notice}>
          离开当前房间后可{initialIntent === 'watch' ? '观战' : '进入'}房间 {initialRoom}。
        </p>
      )}
      {!connected && room.phase === 'lobby' && (
        <div className={`${styles.onlineNotice} ${styles.offline}`}>
          <WifiOff size={16} aria-hidden="true" />
          <span role="status">联机连接尚未就绪</span>
          <Button variant="secondary" onClick={onReconnect}>
            重试连接
          </Button>
        </div>
      )}
      {room.phase === 'lobby' && (
        <OnlineLobby
          connected={connected}
          variant={variant}
          roomId={roomId}
          onVariantChange={setVariant}
          onRoomIdChange={setRoomId}
          onCreate={session.create}
          onJoin={session.join}
          onWatch={session.watch}
        />
      )}
      {(room.phase === 'creating' || room.phase === 'joining' || room.phase === 'watching') && (
        <div className={`${styles.onlinePanel} ${styles.roomPanel}`}>
          <LoadingIndicator>
            {room.phase === 'creating'
              ? '正在创建房间…'
              : room.phase === 'watching'
                ? '正在加载观战棋谱…'
                : '正在加入房间…'}
          </LoadingIndicator>
          {room.phase === 'watching' && (
            <div className={styles.actions}>
              <Button variant="secondary" onClick={session.leave}>
                取消观战
              </Button>
            </div>
          )}
        </div>
      )}
      {'round' in room && (
        <OnlineRoom
          key={room.roomId}
          room={room}
          session={session}
          connected={connected}
          user={user}
          profiles={profiles}
          onInvite={onInvite}
          onReconnect={onReconnect}
          onCopyWatch={onCopyWatch}
          publicChat={publicChat}
        />
      )}
    </>
  );
}
