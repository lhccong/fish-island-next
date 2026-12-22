import { PageFooterOutlet } from '@/shared/ui/PageFooter';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { useCallback, useEffect, useRef } from 'react';
import type { AuthUser } from '@/domain/auth';
import {
  BIRTHDAY_WISH_REMINDER,
  TOURNAMENT_CHALLENGE_REMINDER,
  type CircleReminder,
  type FishCirclePort,
} from '@/domain/fish-circle';
import { Button } from '@/shared/ui/Button';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { ChevronLeft } from 'lucide-react';
import { MomentCard } from './MomentCard';
import { FollowReminderActions } from './FollowReminderActions';
import { ScriptReminderAction } from './ScriptReminderAction';
import type { ReminderActions } from './reminder-actions';
import { usePage } from './use-page';
import styles from './ReminderDetail.module.css';
type Props = {
  service: FishCirclePort;
  user: AuthUser;
  onClose: () => void;
  onViewUser: (id: string, name: string) => void;
  backLabel?: string;
  onRightTopChange?: (id: string, enabled: boolean) => void;
  onMomentChange?: () => void;
} & (
  | { reminder: CircleReminder; momentId?: never; reminderActions: ReminderActions }
  | { reminder?: never; momentId: string; reminderActions?: never }
);
export function ReminderDetail({
  reminder,
  momentId = reminder?.momentId,
  service,
  user,
  onClose,
  backLabel = '返回鱼小圈',
  onViewUser,
  reminderActions,
  onRightTopChange,
  onMomentChange,
}: Props) {
  const load = useCallback(
    async (_page: number, signal: AbortSignal) => ({
      items: momentId ? [await service.detail(momentId, signal)] : [],
      total: momentId ? 1 : 0,
    }),
    [service, momentId],
  );
  const { result, refresh } = usePage(load);
  const followUserId = reminder?.followUserId === user.id ? undefined : reminder?.followUserId;
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => back.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <section className={styles.panel} aria-label={momentId ? '动态详情' : '通知详情'}>
      <div className={styles.header}>
        <button
          ref={back}
          type="button"
          className={styles.back}
          aria-label={backLabel}
          onClick={onClose}
        >
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <h2>详情</h2>
      </div>
      <ScrollArea
        label={momentId ? '动态详情内容' : '通知详情内容'}
        gutter="reserved"
        className={styles.scroll || ''}
      >
        <div className={styles.content}>
          {momentId && result.status === 'loading' && (
            <LoadingIndicator>正在加载动态详情…</LoadingIndicator>
          )}
          {result.status === 'error' && (
            <div className={styles.state} role="alert">
              <p>{result.message}</p>
              <Button variant="secondary" onClick={refresh}>
                重试详情
              </Button>
            </div>
          )}
          {result.status === 'ready' &&
            result.data.items.map((moment) => (
              <MomentCard
                key={moment.id}
                moment={moment}
                variant="detail"
                commentTarget={
                  reminder && (reminder.commentId || reminder.action === 'comment')
                    ? reminder
                    : null
                }
                user={user}
                service={service}
                onRightTopChange={onRightTopChange}
                onRefresh={() => {
                  refresh();
                  onMomentChange?.();
                }}
                onViewUser={onViewUser}
              />
            ))}
          {!momentId && reminder && (
            <div className={styles.state}>
              <div className={styles.message}>
                <p>{reminder.content || '收到一条互动通知'}</p>
                {followUserId && (
                  <div className={styles.actionRegion}>
                    <FollowReminderActions
                      id={followUserId}
                      name={reminder.senderName}
                      actions={reminderActions}
                    />
                  </div>
                )}
                {reminder.scriptUserId && user.role === 'admin' && (
                  <div className={`${styles.actionRegion} ${styles.moderationRegion}`}>
                    <ScriptReminderAction
                      id={reminder.scriptUserId}
                      release={reminderActions.releaseScriptMark}
                    />
                  </div>
                )}
              </div>
              {reminder.image && (
                <img
                  src={reminder.image}
                  alt="通知图片"
                  className={styles.image}
                  referrerPolicy="no-referrer"
                />
              )}
              {!followUserId &&
                !reminder.scriptUserId &&
                reminder.action !== BIRTHDAY_WISH_REMINDER &&
                reminder.action !== TOURNAMENT_CHALLENGE_REMINDER && (
                  <p>此类消息的关联详情尚未迁移。</p>
                )}
            </div>
          )}
        </div>
        <PageFooterOutlet />
      </ScrollArea>
    </section>
  );
}
