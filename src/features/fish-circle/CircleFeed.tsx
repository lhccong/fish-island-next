import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { PageFooterOutlet } from '@/shared/ui/PageFooter';
import { InfiniteScroll } from '@/shared/ui/InfiniteScroll';
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { AuthUser } from '@/domain/auth';
import type { CircleReminder, FishCirclePort } from '@/domain/fish-circle';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { ReminderDetail } from './ReminderDetail';
import type { ReminderActions } from './reminder-actions';
import { MomentCard } from './MomentCard';
import { MomentEditor } from './MomentEditor';
import { Camera, RefreshCw, Images, UserRound } from 'lucide-react';
import { CircleNotifications } from './CircleNotifications';
import { CircleCover } from './CircleCover';
import { PinnedMoments } from './PinnedMoments';
import { BackToTop } from '@/shared/ui/BackToTop';
import { usePage } from './use-page';
import styles from './Circle.module.css';
interface Props {
  renderLayout: (slots: {
    header: ReactNode;
    content: ReactNode;
    contentScroll: false;
  }) => ReactNode;
  service: FishCirclePort;
  user: AuthUser;
  userId: string;
  name: string;
  onExit: () => void;
  onViewUser: (id: string, name: string) => void;
  reminderActions: ReminderActions;
  sharedMoment: { id: string; close: (() => void) | undefined };
}
export function CircleFeed({
  service,
  user,
  userId,
  name,
  onViewUser,
  renderLayout,
  onExit,
  reminderActions,
  sharedMoment,
}: Props) {
  const load = useCallback(
    (p: number, signal: AbortSignal) => service.list(p, userId, signal),
    [service, userId],
  );
  const { result, refresh, loadMore, loadingMore, error: pageError, hasMore } = usePage(load);
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<CircleReminder | null>(null);
  const detail = sharedMoment.id
    ? { momentId: sharedMoment.id }
    : selected
      ? { reminder: selected }
      : null;
  const showingDetail = detail !== null;
  const feedViewport = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  const hasMoments = result.status === 'ready' && result.data.items.length > 0;
  useLayoutEffect(() => {
    if (!showingDetail) returnFocus.current?.focus({ preventScroll: true });
  }, [showingDetail]);
  const content = (
    <div className={styles.feed}>
      <CircleCover
        onExit={onExit}
        actions={
          <>
            <button
              type="button"
              aria-label="全部动态"
              title="全部动态"
              aria-pressed={!userId}
              onClick={() => onViewUser('', '')}
            >
              <Images size={19} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="我的鱼小圈"
              title="我的鱼小圈"
              aria-pressed={userId === user.id}
              onClick={() => onViewUser(user.id, user.name)}
            >
              <UserRound size={19} aria-hidden="true" />
            </button>
            <button
              type="button"
              title="刷新动态"
              aria-label="刷新动态"
              disabled={result.status === 'loading'}
              onClick={() => {
                refresh();
              }}
            >
              <RefreshCw size={16} aria-hidden="true" />
            </button>
            <CircleNotifications
              service={service}
              onViewDetail={(reminder, trigger) => {
                returnFocus.current = trigger;
                setSelected(reminder);
              }}
            />
            <button
              type="button"
              aria-label="发布动态"
              title="发布动态"
              onClick={() => setPublishing(true)}
            >
              <Camera size={16} aria-hidden="true" />
            </button>
          </>
        }
        service={service}
        userId={userId || user.id}
        fallbackName={name || user.name}
        fallbackAvatar={userId && userId !== user.id ? '' : user.avatarUrl || ''}
        own={!userId || userId === user.id}
        filtered={!!userId}
        onBack={() => onViewUser('', '')}
        onViewSelf={() => onViewUser(user.id, user.name)}
      />
      <div className={styles.layout}>
        {result.status === 'ready' && (
          <PinnedMoments
            moments={result.data.items.filter((m) => m.top)}
            onSelect={(id) => {
              const element = document.getElementById(`circle-moment-${id}`);
              element?.scrollIntoView({ block: 'start', behavior: 'instant' });
              element?.focus({ preventScroll: true });
            }}
          />
        )}
        <div className={styles.timeline}>
          {notice && <p role="status">{notice}</p>}
          {result.status === 'loading' && <LoadingIndicator>正在加载鱼小圈…</LoadingIndicator>}
          {result.status === 'error' && (
            <div className={styles.state} role="alert">
              <p>{result.message}</p>
              <button type="button" onClick={refresh}>
                重试动态
              </button>
            </div>
          )}
          {result.status === 'ready' && (
            <>
              {result.data.items.length ? (
                result.data.items.map((moment) => (
                  <MomentCard
                    key={moment.id}
                    moment={moment}
                    user={user}
                    service={service}
                    onRefresh={refresh}
                    onViewUser={onViewUser}
                  />
                ))
              ) : (
                <p className={styles.state}>还没有动态，分享第一条摸鱼日常吧</p>
              )}
              <InfiniteScroll
                enabled={!showingDetail}
                label="动态"
                hasMore={hasMore}
                loading={loadingMore}
                error={pageError}
                onLoadMore={loadMore}
              />
            </>
          )}
        </div>
      </div>
      {publishing && (
        <MomentEditor
          original={null}
          service={service}
          onClose={() => setPublishing(false)}
          onSaved={() => {
            setPublishing(false);
            setNotice('发布成功');
            refresh();
          }}
        />
      )}
    </div>
  );
  return renderLayout({
    header: (
      <div className={styles.header}>
        <h1>鱼小圈</h1>
        <span>{name ? `${name}的动态` : '发现岛友的新鲜事'}</span>
      </div>
    ),
    contentScroll: false,
    content: (
      <div className={styles.workspace}>
        <div className={styles.feedPane} hidden={showingDetail} data-has-moments={hasMoments}>
          {!showingDetail && hasMoments && (
            <BackToTop viewportRef={feedViewport} className={styles.backToTop} />
          )}
          <ScrollArea label="鱼小圈列表滚动区" viewportRef={feedViewport}>
            {content}
            <PageFooterOutlet />
          </ScrollArea>
        </div>
        {detail && (
          <ReminderDetail
            key={sharedMoment.id ? `share:${sharedMoment.id}` : selected?.id}
            {...detail}
            service={service}
            user={user}
            onClose={() => {
              if (sharedMoment.id) sharedMoment.close?.();
              else setSelected(null);
            }}
            onViewUser={onViewUser}
            reminderActions={reminderActions}
          />
        )}
      </div>
    ),
  });
}
