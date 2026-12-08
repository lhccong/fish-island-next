import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { UserCardPort } from '@/domain/account-tools';
import type { AuthUser } from '@/domain/auth';
import { supportsXiangqiSpectators, turnSide } from '@/domain/xiangqi';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { OnlinePlayers } from './OnlinePlayers';
import { RoundView } from './RoundView';
import type { ActiveRoom, OnlineSession } from './online-session';
import styles from './Xiangqi.module.css';

export function OnlineRoom({
  room,
  session,
  connected,
  user,
  profiles,
  onInvite,
  onReconnect,
  onCopyWatch,
  publicChat,
}: {
  room: ActiveRoom;
  session: OnlineSession;
  connected: boolean;
  user: Pick<AuthUser, 'name' | 'avatarUrl'>;
  profiles: Pick<UserCardPort, 'userCard'>;
  onInvite: (roomId: string, signal: AbortSignal) => Promise<void>;
  onReconnect: () => void;
  onCopyWatch: (roomId: string) => Promise<void>;
  publicChat: ReactNode;
}) {
  const { phase, roomId, round } = room;
  const waiting = phase === 'waiting';
  const watching = 'players' in room;
  const side = 'side' in room ? room.side : 'red';
  const pending = phase === 'playing' && room.pending;
  const locked = phase !== 'playing' || pending || turnSide(round) !== side;
  const [inviteState, setInviteState] = useState<'loading' | 'success' | 'error'>();
  const [copy, setCopy] = useState<'success' | 'error'>();
  const invitation = useRef<AbortController | null>(null);
  useEffect(() => () => invitation.current?.abort(), []);

  async function invite() {
    if (invitation.current) return;
    const request = new AbortController();
    invitation.current = request;
    setInviteState('loading');
    try {
      await onInvite(roomId, request.signal);
      if (!request.signal.aborted) setInviteState('success');
    } catch {
      if (!request.signal.aborted) setInviteState('error');
    } finally {
      if (invitation.current === request) invitation.current = null;
    }
  }

  async function copyWatch() {
    try {
      await onCopyWatch(roomId);
      setCopy('success');
    } catch {
      setCopy('error');
    }
  }

  let turnStatus;
  if (waiting) turnStatus = <LoadingIndicator compact>等待好友加入…</LoadingIndicator>;
  if (pending) turnStatus = <LoadingIndicator compact>正在确认着法…</LoadingIndicator>;
  if (phase === 'paused') turnStatus = <strong role="status">对局已暂停</strong>;
  if (phase === 'watch-paused')
    turnStatus = <strong role="status">{room.closed ? '观战已结束' : '观战已暂停'}</strong>;

  return (
    <div className={styles.onlineRoom}>
      <div className={styles.roomToolbar}>
        <h2>
          {watching ? '观战 · ' : ''}房间 {roomId}
        </h2>
        <div className={styles.actions}>
          {waiting && (
            <Button
              onClick={() => void invite()}
              disabled={inviteState === 'loading' || inviteState === 'success'}
            >
              发送邀请
            </Button>
          )}
          {phase === 'playing' && supportsXiangqiSpectators(roomId) && (
            <Button variant="secondary" onClick={() => void copyWatch()}>
              复制观战链接
            </Button>
          )}
          {phase === 'watch-paused' &&
            !room.closed &&
            (connected ? (
              <Button onClick={() => session.watch(roomId)}>重新观战</Button>
            ) : (
              <Button variant="secondary" onClick={onReconnect}>
                重试连接
              </Button>
            ))}
          <Button variant="secondary" onClick={session.leave}>
            {watching ? '退出观战' : '离开房间'}
          </Button>
        </div>
        {waiting && inviteState && (
          <div className={styles.toolbarFeedback}>
            {inviteState === 'loading' ? (
              <LoadingIndicator compact>正在发送…</LoadingIndicator>
            ) : (
              <span role={inviteState === 'error' ? 'alert' : 'status'}>
                {inviteState === 'success' ? '已发送到公共聊天室' : '邀请发送失败，请重试。'}
              </span>
            )}
          </div>
        )}
        {copy && (
          <p role={copy === 'success' ? 'status' : 'alert'} className={styles.toolbarFeedback}>
            {copy === 'success' ? '观战链接已复制' : '复制失败，可将房间号发给好友。'}
          </p>
        )}
      </div>
      <RoundView
        round={round}
        orientation={side}
        locked={locked}
        players={<OnlinePlayers room={room} user={user} profiles={profiles} />}
        turnStatus={turnStatus}
        sidebar={publicChat}
        onMove={session.move}
      />
    </div>
  );
}
