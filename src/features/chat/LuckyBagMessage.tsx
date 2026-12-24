import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useStore } from 'zustand';
import type { LuckyBagDetail } from '@/domain/chat';
import { useLuckyBagDue } from './lucky-bag-presentation';
import { LuckyBagArtwork } from './LuckyBagArtwork';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { useGiftAction } from './useGiftAction';
import { useChatRealtime } from './realtime-context';
import { LuckyBagDetailView } from './LuckyBagDetailView';
import styles from './LuckyBag.module.css';
import listStyles from './ActiveLuckyBags.module.css';

const drawTime = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function LuckyBagRow({ detail, status }: { detail: LuckyBagDetail; status: string }) {
  return (
    <>
      <LuckyBagArtwork size={48} decorative />
      <span className={listStyles.info}>
        <strong>{detail.name || '福袋'}</strong>
        <span className={listStyles.meta}>
          <span>{detail.creatorName || '岛友'}</span>
          <time dateTime={new Date(detail.drawTime).toISOString()}>
            {drawTime.format(detail.drawTime)} 开奖
          </time>
        </span>
      </span>
      <span className={listStyles.reward}>
        <span>
          <strong>{detail.totalAmount}</strong> 积分
        </span>
        <span className={detail.joined ? listStyles.joined : undefined}>{status}</span>
      </span>
      <ChevronRight size={16} aria-hidden="true" className={listStyles.arrow} />
    </>
  );
}

export function LuckyBagMessage({
  id,
  initialDetail,
  variant = 'message',
}: {
  id: string;
  initialDetail?: LuckyBagDetail;
  variant?: 'message' | 'list';
}) {
  const { luckyBags } = useChatRealtime();
  const entry = useMemo(() => luckyBags.entry(id, initialDetail), [luckyBags, id, initialDetail]);
  useEffect(() => entry.retain(), [entry]);
  useEffect(() => {
    if (initialDetail) entry.acceptSnapshot(initialDetail);
  }, [entry, initialDetail]);
  const { detail, loading, error, joining, joinError } = useStore(entry.store);
  const due = useLuckyBagDue(detail);
  const status =
    detail?.status === 1
      ? '已开奖'
      : detail?.status === 2
        ? '已过期'
        : due
          ? '等待开奖'
          : detail?.joined
            ? '已参与'
            : '';
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const descriptionId = useId();
  const row = variant === 'list' && detail;
  const { trigger: joinTrigger, run: join, verification } = useGiftAction(entry.join);
  const showJoin = variant === 'message' && detail?.status === 0 && !detail.joined && !due;
  const progress = joining ? '参与中' : loading ? '刷新中' : undefined;
  return (
    <span className={row ? listStyles.item : styles.message} data-lucky-bag="true">
      <Button
        ref={trigger}
        variant="secondary"
        className={row ? listStyles.row : styles.card}
        aria-label={`查看福袋：${detail?.name || '福袋'}`}
        aria-describedby={descriptionId}
        onClick={() => {
          setOpen(true);
          void entry.load();
        }}
      >
        {row ? (
          <span className={listStyles.summary} id={descriptionId}>
            <LuckyBagRow detail={row} status={status || '查看并参与'} />
          </span>
        ) : (
          <>
            <LuckyBagArtwork size={64} decorative />
            <strong>{detail?.name || '福袋'}</strong>
            <span className={styles.cardMeta} id={descriptionId} aria-live="polite">
              {detail ? (
                `${detail.totalAmount} 积分${status ? ` · ${status}` : ''}`
              ) : error ? (
                '加载失败，点击重试'
              ) : loading ? (
                <LoadingIndicator compact>福袋加载中…</LoadingIndicator>
              ) : (
                '查看福袋'
              )}
            </span>
          </>
        )}
      </Button>
      {showJoin && (
        <Button
          className={styles.join}
          aria-label={progress}
          disabled={joining || loading}
          ref={joinTrigger}
          onClick={join}
        >
          {progress ? <LoadingIndicator compact>{progress}</LoadingIndicator> : '直接参与'}
        </Button>
      )}
      {verification}
      {showJoin && joinError && !open && (
        <span className={styles.joinError} role="alert">
          {joinError}
        </span>
      )}
      <Dialog
        layer={row ? 'nested' : 'default'}
        title="福袋详情"
        description="参与后等待系统开奖"
        hideDescription
        open={open}
        onOpenChange={setOpen}
        returnFocusRef={trigger}
        className={styles.dialog ?? ''}
        dismissLabel="关闭福袋详情"
        showCloseAction={false}
      >
        {open && <LuckyBagDetailView id={id} />}
      </Dialog>
    </span>
  );
}
