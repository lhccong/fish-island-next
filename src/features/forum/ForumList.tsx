import { PageFooterOutlet } from '@/shared/ui/PageFooter';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { List } from 'lucide-react';
import type { AuthUser } from '@/domain/auth';
import { ForumPostCard } from './ForumPostCard';
import {
  forumRegions,
  getForumRegion,
  type ForumCategory,
  type ForumPort,
  type ForumFilter,
  type ForumMapPort,
} from '@/domain/forum';
import { Button } from '@/shared/ui/Button';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { InfiniteScroll, useInfinitePages } from '@/shared/ui/InfiniteScroll';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { Select } from '@/shared/ui/Select';
import { ForumTags } from './ForumTags';
import { ForumTabs } from './ForumTabs';
import { ForumMapCanvas, type ForumMapAppearance } from './ForumMapCanvas';
import { useForumRegions } from './use-forum-regions';
import { useForumMapMarkers } from './use-forum-map-markers';
import { ForumMapToolbar } from './ForumMapToolbar';
import { ForumMapPreview } from './ForumMapPreview';
import styles from './Forum.module.css';
import mapStyles from './ForumMap.module.css';

const allRegions = 'all';

export function ForumList({
  service,
  map,
  appearance,
  active,
  user,
  onLogin,
  onOpen,
  onEdit,
  onCreate,
  revision,
}: {
  service: ForumPort;
  map: ForumMapPort<HTMLElement>;
  appearance: ForumMapAppearance;
  active: boolean;
  user: AuthUser | null;
  onLogin: () => void;
  onOpen: (id: string) => void;
  onEdit: (id: string) => void;
  onCreate: () => void;
  revision: number;
}) {
  const [filter, setFilter] = useState<Omit<ForumFilter, 'regionCode'>>({
    tab: 'latest',
    search: '',
    tag: '',
  });
  const [regionSelection, setRegionSelection] = useState<{
    code: string;
    source: 'map' | 'filter';
  }>();
  const [removed, setRemoved] = useState<string[]>([]);
  const [resultsOpen, setResultsOpen] = useState(true);
  const [visited, setVisited] = useState(active);
  if (active && !visited) setVisited(true);
  const viewport = useRef<HTMLDivElement>(null);
  const regionCode = regionSelection?.code;
  useLayoutEffect(() => {
    viewport.current?.scrollTo({ top: 0 });
  }, [regionCode]);
  const load = useCallback(
    (page: number, signal: AbortSignal) => {
      void revision;
      return service.list({ ...filter, ...(regionCode ? { regionCode } : {}) }, page, signal);
    },
    [service, filter, regionCode, revision],
  );
  const list = useInfinitePages(load);
  const stats = useForumRegions(service, revision, visited, filter.category);
  const regionOptions = useMemo(() => {
    const counts = new Map(
      stats.result.status === 'ready'
        ? stats.result.items.map(({ code, count }) => [code, count])
        : [],
    );
    return [
      { value: allRegions, label: '全部地区' },
      ...forumRegions.map(({ value, label }) => ({
        value,
        label: counts.has(value) ? `${label} · ${counts.get(value)} 篇` : label,
      })),
    ];
  }, [stats.result]);
  const region = getForumRegion(regionCode ?? '');
  const filterRegionCode = regionSelection?.source === 'filter' ? regionCode : undefined;
  const center = useMemo(
    () => (region ? { latitude: region.lat, longitude: region.lng } : undefined),
    [region],
  );
  const mapPins = useForumMapMarkers(
    filterRegionCode,
    list.result.status === 'ready' ? list.result.data.items : undefined,
    stats.result.status === 'ready' ? stats.result.items : undefined,
    removed,
    regionSelection?.source === 'map' ? regionCode : undefined,
  );
  const preview = active ? mapPins.selected : undefined;
  function updateFilter(update: (current: typeof filter) => typeof filter) {
    mapPins.close();
    setFilter(update);
  }
  function pickRegion(code: string, source: 'map' | 'filter' = 'filter') {
    const next = code === allRegions ? undefined : code;
    if (next === regionCode && source === regionSelection?.source) return;
    mapPins.close();
    setRegionSelection(next ? { code: next, source } : undefined);
  }
  function pickCategory(category: ForumCategory | undefined) {
    if (category !== filter.category) {
      updateFilter((value) => ({ ...value, category }));
      viewport.current?.scrollTo({ top: 0 });
    }
    setResultsOpen(true);
  }
  const total =
    stats.result.status === 'ready'
      ? stats.result.items.reduce((sum, item) => sum + item.count, 0)
      : null;
  return (
    <div className={mapStyles.workspace} data-results-open={resultsOpen || Boolean(preview)}>
      <ForumMapToolbar
        category={filter.category}
        onCategoryChange={pickCategory}
        onSearch={(value) => {
          updateFilter((current) => ({ ...current, search: value }));
          setResultsOpen(true);
          viewport.current?.scrollTo({ top: 0 });
        }}
        onPublish={user ? onCreate : onLogin}
        onResetRegion={region ? () => pickRegion(allRegions) : undefined}
      />
      <div className={mapStyles.mapPane}>
        {visited && (
          <ForumMapCanvas
            port={map}
            appearance={appearance}
            center={center}
            markers={mapPins.markers}
            onMarker={(marker, view) => {
              if (marker.id.startsWith('region:')) {
                const code = marker.id.slice(7);
                if (code === regionCode) view.focus(marker);
                pickRegion(code, 'map');
                setResultsOpen(true);
              } else mapPins.open(marker.id);
            }}
          />
        )}
        <div className={mapStyles.mapNotice}>
          {stats.result.status === 'loading' && (
            <LoadingIndicator compact>正在加载地区统计…</LoadingIndicator>
          )}
          {stats.result.status === 'error' && (
            <Button variant="secondary" onClick={stats.retry}>
              重试地区统计
            </Button>
          )}
          {total !== null && `${total.toLocaleString('zh-CN')} 篇有位置的帖子`}
        </div>
      </div>
      <div
        className={mapStyles.results}
        data-preview={preview ? (preview.posts.length === 1 ? 'single' : 'group') : undefined}
      >
        {preview && (
          <ForumMapPreview
            selection={preview}
            onOpen={onOpen}
            onClose={() => mapPins.close(true)}
          />
        )}
        <div className={mapStyles.resultsBar} hidden={Boolean(preview)}>
          <h2 className={mapStyles.resultsTitle}>{region ? `${region.label}帖子` : '全部帖子'}</h2>
          <Button
            className={mapStyles.resultsToggle ?? ''}
            variant="secondary"
            aria-expanded={resultsOpen}
            aria-controls="forum-map-results"
            onClick={() => setResultsOpen((open) => !open)}
          >
            <List size={16} aria-hidden="true" />
            {resultsOpen ? '收起列表' : '查看帖子'}
          </Button>
        </div>
        <div
          className={mapStyles.resultsBody}
          id="forum-map-results"
          hidden={!resultsOpen || Boolean(preview)}
        >
          <ScrollArea label="论坛帖子" gutter="reserved" viewportRef={viewport}>
            <div className={mapStyles.list}>
              <section aria-label="论坛筛选" className={mapStyles.listFilters}>
                <Select
                  label="筛选地区"
                  value={filterRegionCode ?? allRegions}
                  options={regionOptions}
                  onValueChange={pickRegion}
                />
                <ForumTags
                  service={service}
                  value={filter.tag}
                  onChange={(tag) => updateFilter((f) => ({ ...f, tag }))}
                />
              </section>
              <section aria-label="帖子列表">
                <div className={styles.listHeader}>
                  <ForumTabs
                    value={filter.tab}
                    onChange={(value) => {
                      if ((value === 'my' || value === 'saved') && !user) onLogin();
                      else updateFilter((f) => ({ ...f, tab: value }));
                    }}
                  />
                </div>
                {list.result.status === 'loading' ? (
                  <div className={styles.status}>
                    <LoadingIndicator>正在加载帖子…</LoadingIndicator>
                  </div>
                ) : list.result.status === 'error' ? (
                  <div className={styles.status} role="alert">
                    <p>{list.result.message}</p>
                    <Button onClick={list.refresh}>重试帖子</Button>
                  </div>
                ) : (
                  <>
                    {!list.result.data.items.length && (
                      <div className={styles.status}>
                        <h2>还没有帖子</h2>
                        <p>
                          {filter.search || filter.tag || filter.category || regionCode
                            ? '调整搜索或筛选条件后再试。'
                            : '来分享你的第一个话题吧。'}
                        </p>
                      </div>
                    )}
                    <div className={mapStyles.posts}>
                      {list.result.data.items
                        .filter((post) => !removed.includes(post.id))
                        .map((post) => (
                          <ForumPostCard
                            key={`${revision}:${post.id}`}
                            initial={post}
                            user={user}
                            service={service}
                            onLogin={onLogin}
                            onOpen={() => onOpen(post.id)}
                            onEdit={() => onEdit(post.id)}
                            onDeleted={() => {
                              setRemoved((ids) => [...ids, post.id]);
                              stats.retry();
                            }}
                          />
                        ))}
                    </div>
                    <InfiniteScroll
                      label="帖子"
                      hasMore={list.hasMore}
                      loading={list.loadingMore}
                      error={list.error}
                      onLoadMore={list.loadMore}
                    />
                  </>
                )}
              </section>
            </div>
            <PageFooterOutlet />
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}
