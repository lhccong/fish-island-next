import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Pin } from 'lucide-react';
import type { Moment } from '@/domain/fish-circle';
import { Button } from '@/shared/ui/Button';
import { InfiniteScroll } from '@/shared/ui/InfiniteScroll';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { CircleAvatar } from './CircleAvatar';
import { MomentImage } from './MomentImage';
import { formatMomentTime } from './format-time';
import type { usePage } from './use-page';
import styles from './PinnedMoments.module.css';

interface Props {
  page: ReturnType<typeof usePage<Moment>>;
  active: boolean;
  onSelect: (id: string) => void;
}

function PinPreview({ moment }: { moment: Moment }) {
  const images = moment.media.filter((item) => item.type === 'image');
  const excerpt = moment.content || moment.music?.name || (images.length ? '' : '视频动态');
  return (
    <>
      <CircleAvatar name={moment.userName} src={moment.avatar} size="small" />
      <span className={styles.copy}>
        <span className={styles.author}>
          {moment.userName}
          <time>{formatMomentTime(moment.createdAt)}</time>
        </span>
        {excerpt && <span className={styles.excerpt}>{excerpt}</span>}
        {images.length > 0 && (
          <span className={styles.photos} data-count={Math.min(images.length, 3)}>
            {images.slice(0, 3).map((image, index) => (
              <span className={styles.photo} key={`${image.url}-${index}`}>
                <MomentImage src={image.url} alt={`置顶图片 ${index + 1}`} compact />
                {index === 2 && images.length > 3 && (
                  <span className={styles.extra}>+{images.length - 3}</span>
                )}
              </span>
            ))}
          </span>
        )}
      </span>
    </>
  );
}

export function PinnedMoments({ page, active, onSelect }: Props) {
  const { result, refresh, hasMore, error, loadingMore, loadMore } = page;
  const [expanded, setExpanded] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  const opener = useRef<HTMLButtonElement | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!active || !opener.current) return;
    const target = opener.current.isConnected ? opener.current : viewport.current;
    target?.focus({ preventScroll: true });
    opener.current = null;
  }, [active]);
  const title = (
    <>
      <Pin size={15} aria-hidden="true" />
      置顶动态
      {result.status === 'ready' && <span>{result.data.total} 条</span>}
    </>
  );
  return (
    <aside className={styles.panel} aria-label="置顶动态">
      <h2 className={styles.heading}>{title}</h2>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        {title}
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div className={styles.body} data-expanded={expanded}>
        <ScrollArea
          label="置顶动态滚动区"
          viewportRef={viewport}
          className={styles.scroll ?? ''}
          gutter="reserved"
        >
          <div className={styles.list}>
            {result.status === 'loading' && <LoadingIndicator>正在加载置顶动态…</LoadingIndicator>}
            {result.status === 'error' && (
              <div role="alert" className={styles.state}>
                {result.message}
                <Button variant="secondary" onClick={refresh}>
                  重试置顶动态
                </Button>
              </div>
            )}
            {result.status === 'ready' && (
              <>
                {!result.data.items.length && <p className={styles.state}>暂无置顶动态</p>}
                {result.data.items.map((moment) => (
                  <button
                    type="button"
                    key={moment.id}
                    className={styles.item}
                    onClick={(event) => {
                      opener.current = event.currentTarget;
                      onSelect(moment.id);
                    }}
                    aria-label={`查看置顶动态：${moment.userName}，${(moment.content || moment.music?.name || '查看详情').slice(0, 30)}`}
                  >
                    <PinPreview moment={moment} />
                  </button>
                ))}
                {(hasMore || result.data.items.length > 10 || error) && (
                  <InfiniteScroll
                    enabled={active}
                    label="置顶动态"
                    hasMore={hasMore}
                    loading={loadingMore}
                    error={error}
                    onLoadMore={loadMore}
                  />
                )}
              </>
            )}
          </div>
        </ScrollArea>
      </div>
    </aside>
  );
}
