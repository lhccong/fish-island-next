import { useCallback, useId, useRef, useState } from 'react';
import type { AdminPort, ApiAccessAccount, ApiAccessQuery, ApiAccessReason } from '@/domain/admin';
import { Button } from '@/shared/ui/Button';
import { InfiniteScroll, useInfinitePages } from '@/shared/ui/InfiniteScroll';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { Select } from '@/shared/ui/Select';
import { Toast } from '@/shared/ui/Toast';
import { TableImage } from './TableImage';
import { VerificationAction } from './VerificationAction';
import base from './Admin.module.css';
import styles from './ApiAccessPanel.module.css';

const timeZone = 'Asia/Shanghai';
const dateFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const timeFormat = new Intl.DateTimeFormat('zh-CN', {
  timeZone,
  timeStyle: 'medium',
  hourCycle: 'h23',
});
const eventTimeFormat = new Intl.DateTimeFormat('zh-CN', {
  timeZone,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  fractionalSecondDigits: 3,
  hourCycle: 'h23',
});
const reasonLabels: Record<ApiAccessReason, string> = {
  RATE_LIMIT: '触发限频',
  REPEAT_SUBMIT: '重复提交被拦截',
  MISSING_TICKET: '缺少操作凭证',
  INVALID_TICKET: '操作凭证无效',
  FARM_RESTRICTED: '偷菜权限受限',
  HIGH_FREQUENCY: '农场访问频率偏高',
};

function recentDays() {
  const now = Date.now();
  return Array.from({ length: 7 }, (_, index) => {
    const value = dateFormat.format(now - index * 86_400_000);
    const label = index === 0 ? `今天 ${value}` : index === 1 ? `昨天 ${value}` : value;
    return { value, label };
  });
}

export function ApiAccessPanel({ port }: { port: AdminPort }) {
  const [options] = useState(recentDays);
  const [day, setDay] = useState(options[0]!.value);
  const [draft, setDraft] = useState('');
  const [userId, setUserId] = useState('');
  const [validation, setValidation] = useState('');

  return (
    <div className={base.workspace}>
      <section className={`${base.tablePanel} ${styles.panel}`} aria-label="接口异常记录">
        <div className={styles.filters}>
          <div className={base.field}>
            <span>日期（北京时间）</span>
            <Select label="日期（北京时间）" value={day} options={options} onValueChange={setDay} />
          </div>
          <form
            className={styles.search}
            role="search"
            aria-label="按账号筛选"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              const id = draft.trim();
              if (
                id &&
                (!/^[1-9]\d{0,18}$/.test(id) || (id.length === 19 && id > '9223372036854775807'))
              ) {
                setValidation('请输入有效的账号 ID');
                return;
              }
              setUserId(id);
            }}
          >
            <label className={base.field}>
              账号 ID
              <input
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setValidation('');
                }}
                placeholder="全部账号"
                inputMode="numeric"
                aria-invalid={!!validation}
              />
            </label>
            <Button type="submit">筛选</Button>
            {!!(draft || userId) && (
              <Button
                variant="secondary"
                onClick={() => {
                  setDraft('');
                  setUserId('');
                  setValidation('');
                }}
              >
                清空
              </Button>
            )}
          </form>
        </div>
        {validation && (
          <p role="alert" className={styles.validation}>
            {validation}
          </p>
        )}
        <AccessList key={`${day}:${userId}`} day={day} userId={userId} port={port} />
      </section>
    </div>
  );
}

function AccessList({ day, userId, port }: ApiAccessQuery & { port: AdminPort }) {
  const cursor = useRef<number | null>(null);
  const [notice, setNotice] = useState({ sequence: 0, message: '' });
  const load = useCallback(
    async (page: number, signal: AbortSignal) => {
      const before = page === 1 ? null : cursor.current;
      const data = await port.listApiAccess({ day, userId }, before, signal);
      if (!signal.aborted) cursor.current = data.nextCursor;
      return { items: data.items, hasMore: data.nextCursor !== null && data.nextCursor !== before };
    },
    [day, userId, port],
  );
  const { result, refresh, hasMore, loadingMore, error, loadMore } = useInfinitePages(load);

  return (
    <>
      <div className={styles.toolbar}>
        <p>按当天首次触发时间倒序排列</p>
        <Button variant="secondary" disabled={result.status === 'loading'} onClick={refresh}>
          刷新
        </Button>
      </div>
      {result.status === 'loading' ? (
        <div className={base.empty}>
          <LoadingIndicator>正在加载接口异常记录…</LoadingIndicator>
        </div>
      ) : result.status === 'error' ? (
        <div className={base.empty}>
          <p role="alert">{result.message}</p>
          <Button onClick={refresh}>重试</Button>
        </div>
      ) : result.data.items.length === 0 ? (
        <p className={base.empty}>{userId ? '该账号当天暂无异常记录' : '当天暂无异常记录'}</p>
      ) : (
        <>
          <ul className={styles.accounts} role="list">
            {result.data.items.map((account) => (
              <AccountRow
                key={account.id}
                account={account}
                port={port}
                onVerificationRequested={() =>
                  setNotice(({ sequence }) => ({
                    sequence: sequence + 1,
                    message: `已要求「${account.name.trim() || account.id}」进行滑块验证`,
                  }))
                }
              />
            ))}
          </ul>
          <InfiniteScroll
            label="异常记录"
            hasMore={hasMore}
            loading={loadingMore}
            error={error}
            onLoadMore={loadMore}
          />
        </>
      )}
      {notice.message && <Toast key={notice.sequence} message={notice.message} />}
    </>
  );
}

function AccountRow({
  account,
  port,
  onVerificationRequested,
}: {
  account: ApiAccessAccount;
  port: AdminPort;
  onVerificationRequested: () => void;
}) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const name = account.name.trim() || '未提供昵称';
  return (
    <li className={styles.account}>
      <div className={styles.accountRow}>
        <div className={styles.identity}>
          <TableImage src={account.avatar} name={`${name}的头像`} variant="avatar" />
          <div>
            <strong>{name}</strong>
            <span>账号 ID {account.id}</span>
          </div>
        </div>
        <p className={styles.count}>
          <strong>{account.count}</strong> 次异常
        </p>
        <div className={styles.review}>
          <p className={styles.lastSeen}>
            最近 <Moment value={account.lastAt} />
          </p>
          <div className={styles.actions}>
            <VerificationAction
              port={port}
              userId={account.id}
              name={`${name}（${account.id}）`}
              label="弹验证"
              accessibleName={`弹验证 · ${name}（${account.id}）`}
              onSaved={onVerificationRequested}
            />
            <Button
              variant="secondary"
              aria-label={`${open ? '收起' : '查看'}明细 · ${name}（${account.id}）`}
              aria-expanded={open}
              aria-controls={open ? detailsId : undefined}
              onClick={() => setOpen(!open)}
            >
              {open ? '收起明细' : '查看明细'}
            </Button>
          </div>
        </div>
      </div>
      {open && (
        <ul
          id={detailsId}
          className={styles.signals}
          role="list"
          aria-label={`${name}的接口异常明细`}
        >
          {account.signals.map((item) => (
            <li key={`${item.method} ${item.route} ${item.reason}`}>
              <div>
                <strong>{reasonLabels[item.reason]}</strong>
                <code>
                  {item.method} {item.route}
                </code>
              </div>
              <span>{item.count} 次</span>
              <RecentTimes values={item.recentAt} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function Moment({ value }: { value: number }) {
  return <time dateTime={new Date(value).toISOString()}>{timeFormat.format(value)}</time>;
}

function RecentTimes({ values }: { values: readonly number[] }) {
  const times = new Map<number, number>();
  for (const value of values) times.set(value, (times.get(value) ?? 0) + 1);
  return (
    <div className={styles.recentTimes}>
      <span>最近触发</span>
      <div>
        {[...times].map(([value, count]) => (
          <time key={value} dateTime={new Date(value).toISOString()}>
            {eventTimeFormat.format(value)}
            {count > 1 && ` ×${count}`}
          </time>
        ))}
      </div>
    </div>
  );
}
