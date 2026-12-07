import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { sideName, supportsXiangqiSpectators, turnSide, type Variant } from '@/domain/xiangqi';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { Select } from '@/shared/ui/Select';
import { variants } from './options';
import type { OnlineSession } from './online-session';
import { RoundView } from './RoundView';
import styles from './Xiangqi.module.css';

export function OnlineChess({
  session,
  initialRoom,
  initialIntent,
  onHandled,
  onInvite,
  onReconnect,
  onCopyWatch,
  publicChat,
}: {
  session: OnlineSession;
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
  const [chat, setChat] = useState<'closed' | 'hidden' | 'shown'>('closed');
  const chatId = useId();
  const [roomId, setRoomId] = useState(initialRoom);
  const [copy, setCopy] = useState<{ roomId: string; success: boolean } | null>(null);
  const [feedback, setFeedback] = useState<{
    roomId: string;
    kind: 'loading' | 'success' | 'error';
    text: string;
  } | null>(null);
  const invitation = useRef<AbortController | null>(null);
  const entered = useRef('');
  useEffect(() => {
    const intent = `${initialIntent}:${initialRoom}`;
    if (!initialRoom || !connected || room.phase !== 'lobby' || entered.current === intent) return;
    entered.current = intent;
    if (initialIntent === 'watch') session.watch(initialRoom);
    else session.join(initialRoom, initialIntent === 'enter');
    onHandled();
  }, [connected, initialIntent, initialRoom, onHandled, room.phase, session]);
  useEffect(() => () => invitation.current?.abort(), []);

  async function invite(id: string) {
    if (invitation.current) return;
    const controller = new AbortController();
    invitation.current = controller;
    setFeedback({ roomId: id, kind: 'loading', text: '正在发送…' });
    try {
      await onInvite(id, controller.signal);
      if (!controller.signal.aborted)
        setFeedback({ roomId: id, kind: 'success', text: '已发送到公共聊天室' });
    } catch {
      if (!controller.signal.aborted)
        setFeedback({ roomId: id, kind: 'error', text: '邀请发送失败，请重试。' });
    } finally {
      if (invitation.current === controller) invitation.current = null;
    }
  }

  function leave() {
    invitation.current?.abort();
    invitation.current = null;
    setFeedback(null);
    setCopy(null);
    setChat('closed');
    session.leave();
  }
  async function copyWatch(id: string) {
    try {
      await onCopyWatch(id);
      setCopy({ roomId: id, success: true });
    } catch {
      setCopy({ roomId: id, success: false });
    }
  }
  return (
    <>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {initialRoom && 'roomId' in room && room.roomId !== initialRoom && (
        <p className={styles.notice}>
          离开当前房间后可{initialIntent === 'watch' ? '观战' : '进入'}房间 {initialRoom}。
        </p>
      )}
      {!connected && room.phase === 'lobby' && (
        <div className={styles.notice}>
          <span>联机连接尚未就绪</span>
          <Button variant="secondary" onClick={onReconnect}>
            重试连接
          </Button>
        </div>
      )}
      {room.phase === 'lobby' && (
        <div className={styles.setup}>
          <div className={styles.field}>
            <span>玩法</span>
            <Select
              label="房间玩法"
              value={variant}
              options={variants}
              onValueChange={(value) => setVariant(value === 'hidden' ? 'hidden' : 'normal')}
            />
          </div>
          <Button disabled={!connected} onClick={() => session.create(variant)}>
            创建房间
          </Button>
          <form
            className={styles.join}
            onSubmit={(event) => {
              event.preventDefault();
              session.join(roomId.trim());
            }}
          >
            <label className={styles.field}>
              <span>房间号</span>
              <input
                value={roomId}
                onChange={(event) => setRoomId(event.target.value)}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                maxLength={64}
              />
            </label>
            <div className={styles.actions}>
              <Button type="submit" variant="secondary" disabled={!connected || !roomId.trim()}>
                加入房间
              </Button>
              <Button
                variant="secondary"
                disabled={!connected || !roomId.trim()}
                onClick={() => session.watch(roomId.trim())}
              >
                进入观战
              </Button>
            </div>
          </form>
        </div>
      )}
      {(room.phase === 'creating' || room.phase === 'joining' || room.phase === 'watching') && (
        <>
          <LoadingIndicator>
            {room.phase === 'creating'
              ? '正在创建房间…'
              : room.phase === 'watching'
                ? '正在加载观战棋谱…'
                : '正在加入房间…'}
          </LoadingIndicator>
          {room.phase === 'watching' && (
            <div className={styles.actions}>
              <Button variant="secondary" onClick={leave}>
                取消观战
              </Button>
            </div>
          )}
        </>
      )}
      {room.phase === 'waiting' && (
        <div className={styles.setup}>
          <strong>房间 {room.roomId}</strong>
          <LoadingIndicator compact>等待好友加入…</LoadingIndicator>
          <div className={styles.actions}>
            <Button
              onClick={() => void invite(room.roomId)}
              disabled={feedback?.roomId === room.roomId && feedback.kind !== 'error'}
            >
              发送邀请
            </Button>
            <Button variant="secondary" onClick={leave}>
              离开房间
            </Button>
          </div>
          {feedback?.roomId === room.roomId &&
            (feedback.kind === 'loading' ? (
              <LoadingIndicator compact>{feedback.text}</LoadingIndicator>
            ) : (
              <p role={feedback.kind === 'error' ? 'alert' : 'status'}>{feedback.text}</p>
            ))}
        </div>
      )}
      {(room.phase === 'playing' || room.phase === 'paused') && (
        <>
          <p className={styles.room}>
            房间 {room.roomId} · 你执{sideName[room.side]}
          </p>
          <RoundView
            round={room.round}
            orientation={room.side}
            locked={room.phase === 'paused' || room.pending || turnSide(room.round) !== room.side}
            actions={
              <>
                {room.phase === 'playing' && room.pending && (
                  <LoadingIndicator compact>正在确认着法…</LoadingIndicator>
                )}
                {room.phase === 'playing' && supportsXiangqiSpectators(room.roomId) && (
                  <Button variant="secondary" onClick={() => void copyWatch(room.roomId)}>
                    复制观战链接
                  </Button>
                )}
                <Button variant="secondary" onClick={leave}>
                  离开房间
                </Button>
              </>
            }
            onMove={session.move}
          />
          {copy?.roomId === room.roomId && (
            <p role={copy.success ? 'status' : 'alert'} className={styles.room}>
              {copy.success ? '观战链接已复制' : '复制失败，可将房间号发给好友。'}
            </p>
          )}
        </>
      )}
      {(room.phase === 'spectating' || room.phase === 'watch-paused') && (
        <>
          <p className={styles.room}>观战 · 房间 {room.roomId}</p>
          <div className={styles.players}>
            <span>红方 {room.players.red.name}</span>
            <span>黑方 {room.players.black.name}</span>
          </div>
          <RoundView
            round={room.round}
            orientation="red"
            locked
            actions={
              <>
                {room.phase === 'watch-paused' &&
                  !room.closed &&
                  (connected ? (
                    <Button onClick={() => session.watch(room.roomId)}>重新观战</Button>
                  ) : (
                    <Button variant="secondary" onClick={onReconnect}>
                      重试连接
                    </Button>
                  ))}
                <Button variant="secondary" onClick={leave}>
                  退出观战
                </Button>
              </>
            }
          />
        </>
      )}
      {'roomId' in room && room.phase !== 'joining' && room.phase !== 'watching' && (
        <div>
          <Button
            variant="secondary"
            aria-expanded={chat === 'shown'}
            aria-controls={chatId}
            onClick={() => setChat(chat === 'shown' ? 'hidden' : 'shown')}
          >
            公共聊天
          </Button>
          <div id={chatId} hidden={chat !== 'shown'}>
            {chat !== 'closed' && publicChat}
          </div>
        </div>
      )}
    </>
  );
}
