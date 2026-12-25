import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { UserAvatar } from '@/shared/ui/UserAvatar';
import { useEffect, useRef, useState } from 'react';
import {
  RefreshCw,
  LayoutGrid,
  UsersRound,
  Palette,
  PencilLine,
  Lightbulb,
  Trophy,
} from 'lucide-react';
import type { DrawPort, DrawRealtimePort, DrawIdentity, DrawSettings } from '@/domain/draw';
import { Button } from '@/shared/ui/Button';
import { ScrollArea } from '@/shared/ui/ScrollArea';

import { RoomDirectory } from './RoomDirectory';
import { CreateRoom } from './CreateRoom';
import { DrawCanvas } from './DrawCanvas';
import { RoomActions } from './RoomActions';
import { RoomActivity } from './RoomActivity';
import { RoundClock } from './RoundClock';
import { useDrawRoom } from './useDrawRoom';
import styles from './Draw.module.css';
const statusLabels = { WAITING: '等待开始', PLAYING: '正在绘画', ENDED: '已结束' };
export function DrawWorkspace({
  service,
  realtime,
  user,
  roomId,
  onRoom,
  onLogin,
}: {
  service: DrawPort;
  realtime: DrawRealtimePort;
  user: DrawIdentity | null;
  roomId: string | null;
  onRoom: (id: string | null) => void;
  onLogin: () => void;
}) {
  const data = useDrawRoom(service, realtime, roomId, user?.id ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const controller = useRef(new AbortController());
  useEffect(() => {
    const next = new AbortController();
    controller.current = next;
    return () => next.abort();
  }, [user?.id, roomId]);
  async function run(work: () => Promise<void>) {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      await work();
      if (!controller.current.signal.aborted) data.refresh();
      return true;
    } catch (e) {
      if (!controller.current.signal.aborted)
        setError(e instanceof Error ? e.message : '操作失败，请重试');
      return false;
    } finally {
      if (!controller.current.signal.aborted) setBusy(false);
    }
  }
  async function create(settings: DrawSettings) {
    return run(async () => {
      const id = await service.create(settings, controller.current.signal);
      onRoom(id);
    });
  }
  async function action(
    name: 'join' | 'quit' | 'start' | 'end' | 'next-round' | 'remove',
    id: string,
  ) {
    const ok = await run(async () => {
      await service.action(name, id, controller.current.signal);
    });
    if (ok) {
      if (name === 'join') onRoom(id);
      if (name === 'quit' || name === 'remove') onRoom(null);
    }
    return ok;
  }
  if (!user)
    return (
      <div className={styles.empty}>
        <h2>你来画，我来猜</h2>
        <p>登录后创建房间，和岛友一起接力绘画。</p>
        <Button onClick={onLogin}>登录后开始</Button>
      </div>
    );
  const room = data.room;
  const player = room?.players.find((p) => p.id === user.id);

  const drawing = room?.drawerId === user.id && room.status === 'PLAYING' && Boolean(player);
  return (
    <div className={styles.workspace} data-view={roomId ? 'room' : 'lobby'}>
      <div className={styles.top}>
        <div className={styles.roomHeading}>
          <Palette className={styles.brand} size={28} aria-hidden="true" />
          <h2>{room ? `${room.creatorName}的画室` : '一起画点有趣的'}</h2>
          <p title={room ? `房间 ${room.id} · ${statusLabels[room.status]}` : undefined}>
            {room
              ? `房间 ${room.id} · ${statusLabels[room.status]}`
              : '一人画，大家猜。让灵感在岛友之间接力。'}
          </p>
        </div>
        <div className={styles.actions}>
          <Button
            variant="secondary"
            disabled={busy || data.status === 'loading'}
            onClick={data.refresh}
            aria-label="刷新房间"
          >
            <RefreshCw size={15} aria-hidden="true" />
            <span className={styles.controlLabel}>刷新房间</span>
          </Button>
          {!roomId && <CreateRoom busy={busy} error={error} onCreate={create} />}
          {roomId && (
            <Button variant="secondary" onClick={() => onRoom(null)} aria-label="房间列表">
              <LayoutGrid size={15} aria-hidden="true" />
              <span className={styles.controlLabel}>房间列表</span>
            </Button>
          )}
        </div>
      </div>
      {data.status === 'loading' && <LoadingIndicator>正在同步房间…</LoadingIndicator>}
      {data.error && (
        <div className={styles.feedback} role="alert">
          {data.error}
          <Button variant="secondary" onClick={data.refresh}>
            重试同步
          </Button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {!roomId && (
        <RoomDirectory
          rooms={data.rooms}
          status={data.status}
          busy={busy}
          onRoom={onRoom}
          onJoin={(id) => void action('join', id)}
        />
      )}
      {roomId && data.status === 'ready' && !room && (
        <div className={styles.empty}>
          <h3>房间已关闭或不存在</h3>
          <Button onClick={() => onRoom(null)}>返回房间列表</Button>
        </div>
      )}
      {room && (
        <div className={styles.game}>
          <div className={styles.board}>
            <section className={styles.painting} aria-label="绘画区" data-editable={drawing}>
              <div className={styles.round} role="group" aria-label="本轮信息与操作">
                <div key={`${room.round}:${room.status}`} className={styles.roundInfo}>
                  <span>
                    {room.status === 'ENDED'
                      ? '本局结束'
                      : `第 ${room.round || 0} / ${room.rounds} 轮`}
                  </span>
                  <strong>
                    {room.status === 'ENDED' ? (
                      <Trophy size={19} aria-hidden="true" />
                    ) : drawing || room.status === 'WAITING' ? (
                      <PencilLine size={19} aria-hidden="true" />
                    ) : (
                      <Lightbulb size={19} aria-hidden="true" />
                    )}
                    {room.status === 'WAITING'
                      ? '等待玩家就位'
                      : drawing
                        ? `你的题目：${room.word || '等待题目'}`
                        : room.status === 'ENDED'
                          ? `答案：${room.word || '本局已结束'}`
                          : `提示：${room.hint || '看画猜词'}`}
                  </strong>
                  <span>
                    {room.status === 'PLAYING'
                      ? `${room.drawerName || '画家'} 正在绘画`
                      : room.status === 'ENDED'
                        ? '本局得分已结算'
                        : '至少两人即可开始'}
                  </span>
                </div>
                <div className={styles.roundControls}>
                  {room.status === 'PLAYING' && room.endTime > 0 && (
                    <RoundClock key={room.endTime} endTime={room.endTime} />
                  )}
                  <RoomActions
                    room={room}
                    userId={user.id}
                    admin={user.role === 'admin'}
                    busy={busy}
                    saving={saving}
                    error={error}
                    onAction={action}
                  />
                </div>
              </div>
              <DrawCanvas
                key={`${room.id}:${room.round}:${room.drawerId}`}
                service={service}
                roomId={room.id}
                image={room.image}
                placeholder={
                  room.status === 'WAITING'
                    ? '游戏开始后，画作将在这里展示'
                    : room.status === 'ENDED'
                      ? '本轮没有保存画作'
                      : '画家正在创作，保存后就能看到画作'
                }
                editable={Boolean(drawing)}
                onSaved={data.refresh}
                onPending={setSaving}
              />
            </section>
          </div>
          <aside className={styles.side}>
            <section className={`${styles.panel} ${styles.playerPanel}`} aria-label="玩家与分数">
              <h3>
                <UsersRound size={17} aria-hidden="true" /> 玩家 · {room.count}/{room.maxPlayers}
              </h3>
              <ScrollArea label="玩家列表" className={styles.playerList ?? ''}>
                <ul className={styles.players}>
                  {room.players.map((p) => (
                    <li
                      key={p.id}
                      data-drawing={p.id === room.drawerId && room.status === 'PLAYING'}
                    >
                      <span className={styles.playerIdentity}>
                        <UserAvatar name={p.name} src={p.avatar} />
                        <span>
                          {p.name}
                          <small>
                            {p.id === room.drawerId && room.status === 'PLAYING'
                              ? '绘画中'
                              : p.correct
                                ? '已猜中'
                                : p.id === room.creatorId
                                  ? '房主'
                                  : '猜词中'}
                          </small>
                        </span>
                      </span>
                      <strong key={p.score}>{p.score} 分</strong>
                    </li>
                  ))}
                </ul>
              </ScrollArea>
            </section>
            <RoomActivity
              key={room.id}
              service={service}
              realtime={realtime}
              roomId={room.id}
              user={user}
              guesses={data.guesses}
              getSignal={() => controller.current.signal}
              canGuess={Boolean(
                room.status === 'PLAYING' && room.image && !drawing && !player?.correct,
              )}
              unavailable={
                !player
                  ? '加入房间后可发言'
                  : room.status === 'WAITING'
                    ? '游戏开始后可发言'
                    : room.status === 'ENDED'
                      ? '本局已结束'
                      : busy
                        ? '正在处理房间操作'
                        : ''
              }
              onGuess={data.refresh}
            />
          </aside>
        </div>
      )}
    </div>
  );
}
