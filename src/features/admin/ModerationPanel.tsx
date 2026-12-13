import { useCallback, useRef, useState } from 'react';
import type { AdminPort, AdminRestrictedUser } from '@/domain/admin';
import { Button } from '@/shared/ui/Button';
import { InfiniteScroll, useInfinitePages } from '@/shared/ui/InfiniteScroll';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { EditorFrame } from './EditorFrame';
import { TableImage } from './TableImage';
import styles from './Admin.module.css';
import moderation from './ModerationPanel.module.css';

const categories = [
  {
    kind: 'mute',
    label: '聊天室禁言',
    action: '解除禁言',
    empty: '当前没有被禁言的用户',
    confirm: (name: string) => `解除「${name}」的聊天室禁言？`,
  },
  {
    kind: 'script',
    label: '脚本封禁',
    action: '解除封禁',
    empty: '当前没有脚本封禁用户',
    confirm: (name: string) => `解除「${name}」的脚本封禁，并清除快速抢红包检测次数？`,
  },
  {
    kind: 'steal',
    label: '偷菜封禁',
    action: '解禁偷菜',
    empty: '当前没有偷菜封禁用户',
    confirm: (name: string) => `解除「${name}」的偷菜封禁？`,
  },
] as const;
type RestrictionCategory = (typeof categories)[number];

export function ModerationPanel({ port }: { port: AdminPort }) {
  const [category, setCategory] = useState<RestrictionCategory>(categories[0]);
  return (
    <div className={styles.workspace}>
      <div className={moderation.categories} role="group" aria-label="限制类别">
        {categories.map((option) => (
          <Button
            key={option.kind}
            variant={category === option ? 'primary' : 'secondary'}
            aria-pressed={category === option}
            onClick={() => setCategory(option)}
          >
            {option.label}
          </Button>
        ))}
      </div>
      <RestrictionList key={category.kind} port={port} category={category} />
    </div>
  );
}

function RestrictionList({ port, category }: { port: AdminPort; category: RestrictionCategory }) {
  const { kind, label, action, empty, confirm } = category;
  const cursor = useRef('');
  const load = useCallback(
    async (page: number, signal: AbortSignal) => {
      const data = await port.listRestrictions(kind, page === 1 ? '' : cursor.current, signal);
      if (!signal.aborted) cursor.current = data.items.at(-1)?.id ?? '';
      return data;
    },
    [kind, port],
  );
  const pages = useInfinitePages(load);
  const [target, setTarget] = useState<AdminRestrictedUser | null>(null);
  const [released, setReleased] = useState<ReadonlySet<string>>(new Set());
  const [notice, setNotice] = useState('');
  const origin = useRef<HTMLElement | null>(null);
  const refreshButton = useRef<HTMLButtonElement>(null);
  const getName = (user: AdminRestrictedUser) => user.name.trim() || '未提供昵称';
  const users =
    pages.result.status === 'ready'
      ? pages.result.data.items.filter((user) => !released.has(user.id))
      : [];

  function refresh() {
    setNotice('');
    setReleased(new Set());
    pages.refresh();
  }

  function onReleased(user: AdminRestrictedUser) {
    const row = origin.current?.closest('li');
    origin.current =
      (row?.nextElementSibling ?? row?.previousElementSibling)?.querySelector('button') ??
      refreshButton.current;
    setReleased((previous) => new Set(previous).add(user.id));
    setNotice(`已为「${getName(user)}」${action}${kind === 'script' ? '，检测次数已清零' : ''}`);
    setTarget(null);
  }

  return (
    <section className={`${styles.tablePanel} ${moderation.panel}`} aria-label={`${label}名单`}>
      <div className={moderation.toolbar}>
        <Button
          ref={refreshButton}
          variant="secondary"
          disabled={pages.result.status === 'loading'}
          onClick={refresh}
        >
          刷新
        </Button>
      </div>
      {notice && (
        <p className={moderation.notice} role="status">
          {notice}
        </p>
      )}
      {pages.result.status === 'loading' ? (
        <div className={styles.empty}>
          <LoadingIndicator>正在加载{label}名单…</LoadingIndicator>
        </div>
      ) : pages.result.status === 'error' ? (
        <div className={styles.empty}>
          <p role="alert">{pages.result.message}</p>
          <Button onClick={refresh}>重试</Button>
        </div>
      ) : (
        <>
          {users.length ? (
            <ul className={moderation.list} role="list">
              {users.map((user) => (
                <li key={user.id} className={moderation.row}>
                  <TableImage name={`${getName(user)}的头像`} src={user.avatar} variant="avatar" />
                  <div className={moderation.identity}>
                    <strong>{getName(user)}</strong>
                    <span>账号 ID {user.id}</span>
                  </div>
                  <Button
                    variant="secondary"
                    className={moderation.release}
                    aria-label={`${action} · ${getName(user)}（${user.id}）`}
                    onClick={(event) => {
                      origin.current = event.currentTarget;
                      setTarget(user);
                    }}
                  >
                    {action}
                  </Button>
                </li>
              ))}
            </ul>
          ) : !pages.hasMore ? (
            <p className={styles.empty}>{empty}</p>
          ) : null}
          {(users.length > 0 || pages.hasMore || pages.error) && (
            <InfiniteScroll
              hasMore={pages.hasMore}
              loading={pages.loadingMore}
              error={pages.error}
              onLoadMore={pages.loadMore}
              label={`${label}名单`}
            />
          )}
        </>
      )}
      {target && (
        <EditorFrame
          title={action}
          size="compact"
          submitLabel="确认解除"
          returnFocusRef={origin}
          onClose={() => setTarget(null)}
          onSaved={() => onReleased(target)}
          onSubmit={(signal) => {
            if (kind === 'mute') return port.unmuteUser(target.id, signal);
            if (kind === 'script') return port.markScript(target.id, false, signal);
            return port.setFarmStealBan(target.id, false, signal);
          }}
        >
          <p className={styles.restrictionTarget}>{confirm(getName(target))}</p>
        </EditorFrame>
      )}
    </section>
  );
}
