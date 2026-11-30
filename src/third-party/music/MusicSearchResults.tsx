import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import { InfiniteScroll } from '@/shared/ui/InfiniteScroll';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import type { Song } from './domain';
import type { createMusicSearch } from './search-controller';
import styles from './Music.module.css';

export function MusicSearchResults({
  controller,
  enabled,
  idleMessage,
  renderSongs,
}: {
  controller: ReturnType<typeof createMusicSearch>;
  enabled: boolean;
  idleMessage: string;
  renderSongs: (songs: Song[]) => ReactNode;
}) {
  const state = useStore(controller.store);
  if (state.status === 'loading' && !state.items.length)
    return <LoadingIndicator>正在搜索歌曲…</LoadingIndicator>;
  return (
    <div className={styles.list}>
      {state.status === 'idle' && <p className={styles.empty}>{idleMessage}</p>}
      {state.status === 'ready' && !state.items.length && (
        <p className={styles.empty}>没有找到歌曲，试试其他关键词或来源</p>
      )}
      {renderSongs(state.items)}
      {(state.items.length > 0 || state.error) && (
        <InfiniteScroll
          enabled={enabled}
          label="歌曲"
          hasMore={state.hasMore}
          loading={state.status === 'loading'}
          error={state.error}
          onLoadMore={controller.load}
          {...(state.items.length >= 100 ? { summary: '已显示 100 首，请细化关键词查找' } : {})}
        />
      )}
    </div>
  );
}
