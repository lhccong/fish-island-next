import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { InfiniteScroll } from '@/shared/ui/InfiniteScroll';
import { useCallback, useRef, useState } from 'react';
import { Bell, Check, CheckCheck, RefreshCw, Settings2, Trash2 } from 'lucide-react';
import type { CircleReminder, FishCirclePort } from '@/domain/fish-circle';
import { Popover } from '@/shared/ui/Popover';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { Button } from '@/shared/ui/Button';
import { NotificationBadge } from './notifications/NotificationBadge';
import { useNotifications } from './notifications/notification-context';
import { NotificationRow } from './NotificationRow';
import { usePage } from './use-page';
import { useOperation } from './use-operation';
import styles from './CircleNotifications.module.css';
interface Props {
  service: FishCirclePort;
  onViewDetail: (reminder: CircleReminder, trigger: HTMLButtonElement | null) => void;
}
export function NotificationLauncher({ service, onViewDetail }: Props) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const notifications = useNotifications();
  const { run, pending, error } = useOperation();
  function select(item: CircleReminder) {
    setOpen(false);
    onViewDetail(item, triggerRef.current);
    if (!item.read) {
      void run((signal) => service.reminderAction('read', [item.id], signal)).then((done) => {
        if (done) notifications.refresh();
      });
    }
  }
  return (
    <Popover
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (value) notifications.refresh();
      }}
      trigger={
        <button
          type="button"
          ref={triggerRef}
          aria-label="消息通知"
          title="消息通知"
          className={styles.bell}
        >
          <Bell size={21} aria-hidden="true" />
          <span data-navigation-label>通知</span>
          <NotificationBadge />
        </button>
      }
      label="消息通知"
      heading="全部互动消息"
      className={styles.panel ?? ''}
    >
      {error && <p role="alert">{error}</p>}
      <NotificationList service={service} onSelect={select} reading={pending} />
    </Popover>
  );
}

function NotificationList({
  service,
  onSelect,
  reading,
}: {
  service: FishCirclePort;
  onSelect: (item: CircleReminder) => void;
  reading: boolean;
}) {
  const [deleting, setDeleting] = useState(false);
  const [deleteAll, setDeleteAll] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const load = useCallback(
    (p: number, signal: AbortSignal) => service.reminders(p, signal),
    [service],
  );
  const { result, refresh, loadMore, loadingMore, error: pageError, hasMore } = usePage(load);
  const { run, pending: saving, error } = useOperation();
  const pending = saving || reading;
  const notifications = useNotifications();
  const items = result.status === 'ready' ? result.data.items : [];
  return (
    <>
      <div className={styles.toolbar} role="group" aria-label="通知操作">
        <Button
          variant="secondary"
          className={styles.iconButton}
          aria-label="刷新消息通知"
          title="刷新消息通知"
          disabled={pending || result.status === 'loading'}
          onClick={() => {
            setNotice('');
            refresh();
            notifications.refresh();
          }}
        >
          <RefreshCw size={18} aria-hidden="true" />
        </Button>
        <Button
          variant="secondary"
          className={styles.iconButton}
          aria-label="全部已读"
          title="全部已读"
          disabled={pending || notifications.count === 0}
          onClick={() => {
            setNotice('');
            void run((signal) => service.allReminderAction('read', signal)).then((done) => {
              if (done) {
                setNotice('全部消息已标为已读');
                refresh();
                notifications.refresh();
              }
            });
          }}
        >
          <CheckCheck size={18} aria-hidden="true" />
        </Button>
        <Button
          variant="secondary"
          className={styles.iconButton}
          aria-label={deleting ? '完成' : '管理'}
          title={deleting ? '完成' : '管理'}
          aria-pressed={deleting}
          disabled={pending || !items.length}
          onClick={() => {
            setDeleting(!deleting);
            setDeleteAll(false);
            setIds([]);
          }}
        >
          {deleting ? (
            <Check size={18} aria-hidden="true" />
          ) : (
            <Settings2 size={18} aria-hidden="true" />
          )}
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
      {notifications.error && <p role="alert">未读数暂不可用，刷新消息通知可重试。</p>}
      {pending && <LoadingIndicator compact>正在处理通知…</LoadingIndicator>}
      {notice && <p role="status">{notice}</p>}
      {(deleting || deleteAll) && (
        <div className={styles.confirm}>
          <span>
            {deleteAll
              ? '删除全部通知？包含未加载消息，删除后无法恢复。'
              : `删除所选 ${ids.length} 条通知？`}
          </span>
          <div className={styles.confirmActions}>
            {deleting && (
              <Button
                variant="secondary"
                className={styles.deleteAction}
                disabled={pending || !items.length}
                onClick={() => {
                  setNotice('');
                  setDeleteAll(true);
                }}
              >
                <Trash2 size={16} aria-hidden="true" />
                全部删除
              </Button>
            )}
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => {
                setDeleteAll(false);
                setDeleting(false);
                setIds([]);
              }}
            >
              取消
            </Button>
            <Button
              className={styles.deleteAction}
              variant="secondary"
              disabled={pending || (!deleteAll && !ids.length)}
              onClick={() => {
                setNotice('');
                void run((signal) =>
                  deleteAll
                    ? service.allReminderAction('delete', signal)
                    : service.reminderAction('delete', ids, signal),
                ).then((done) => {
                  if (done) {
                    setDeleting(false);
                    setDeleteAll(false);
                    setIds([]);
                    setNotice('通知已删除');
                    refresh();
                    notifications.refresh();
                  }
                });
              }}
            >
              确认删除
            </Button>
          </div>
        </div>
      )}
      <ScrollArea label="互动消息列表" gutter="reserved" className={styles.list || ''}>
        {result.status === 'loading' && <LoadingIndicator>正在加载消息通知…</LoadingIndicator>}
        {result.status !== 'loading' && (
          <div className={styles.entries}>
            {result.status === 'error' && (
              <div className={styles.state} role="alert">
                <p>{result.message}</p>
                <Button variant="secondary" onClick={refresh}>
                  重试通知
                </Button>
              </div>
            )}
            {result.status === 'ready' && !items.length && (
              <p className={styles.state}>暂无互动消息</p>
            )}
            {items.map((item) => (
              <NotificationRow
                key={item.id}
                item={item}
                deleting={deleting}
                disabled={pending}
                selected={ids.includes(item.id)}
                unread={!item.read}
                onSelected={(checked) =>
                  setIds(checked ? [...ids, item.id] : ids.filter((id) => id !== item.id))
                }
                onOpen={() => onSelect(item)}
              />
            ))}
            {result.status === 'ready' && (
              <InfiniteScroll
                enabled={!pending}
                label="通知"
                hasMore={hasMore}
                loading={loadingMore}
                error={pageError}
                onLoadMore={loadMore}
              />
            )}
          </div>
        )}
      </ScrollArea>
    </>
  );
}
