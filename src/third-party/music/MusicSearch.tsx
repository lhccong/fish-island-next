import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { ListMusic, Sparkles, X } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { DailyMusicList } from './DailyMusicList';
import { MusicSongRows } from './MusicSongRows';
import { songKey, type MusicPort, type MusicSource, type Song } from './domain';
import { createMusicSearch } from './search-controller';
import type { MusicPlayer } from './player-controller';
import { MusicShareButton } from './MusicShareButton';
import { MusicSearchForm } from './MusicSearchForm';
import { MusicSearchResults } from './MusicSearchResults';
import styles from './Music.module.css';

export function MusicSearch({
  port,
  player,
  open,
  onShare,
}: {
  port: MusicPort;
  player: MusicPlayer;
  open: boolean;
  onShare: (song: Song) => void;
}) {
  const [controller] = useState(() => createMusicSearch(port));
  const [source, setSource] = useState<MusicSource>('netease');
  const [tab, setTab] = useState<'search' | 'queue' | 'daily'>('search');
  const queue = useStore(player.store, (state) => state.queue);
  const recommendationSource = useStore(player.store, (state) => state.recommendationSource);
  useEffect(() => {
    controller.activate();
    return () => controller.dispose();
  }, [controller]);
  useEffect(() => {
    if (!open) controller.cancel();
  }, [open, controller]);
  return (
    <>
      <MusicSearchForm
        source={source}
        onSearch={(keyword) => {
          setTab('search');
          controller.search(source, keyword);
        }}
        onSourceChange={(next, keyword) => {
          setSource(next);
          player.changeRecommendationSource(next);
          controller.search(next, keyword);
        }}
      />
      <div className={styles.toolbar}>
        <div className={styles.tabs} role="group" aria-label="音乐列表切换">
          <Button
            variant="secondary"
            aria-pressed={tab === 'search'}
            onClick={() => setTab('search')}
          >
            搜索结果
          </Button>
          <Button
            variant="secondary"
            aria-pressed={tab === 'queue'}
            onClick={() => setTab('queue')}
          >
            <ListMusic size={16} aria-hidden="true" />
            待播 {queue.length}
          </Button>
        </div>
        <div className={styles.discovery}>
          <Button
            variant="secondary"
            aria-pressed={tab === 'daily'}
            onClick={() => setTab('daily')}
          >
            每日30首
          </Button>
          <Button
            variant="secondary"
            aria-pressed={!!recommendationSource}
            onClick={() => player.toggleRecommendations(source)}
          >
            <Sparkles size={16} aria-hidden="true" />
            今日推荐
          </Button>
        </div>
      </div>
      <ScrollArea
        gutter="reserved"
        fillContent
        label={tab === 'daily' ? '每日30首歌曲' : tab === 'search' ? '音乐搜索结果' : '待播队列'}
        className={styles.scroll ?? ''}
      >
        {tab === 'daily' ? (
          open && <DailyMusicList port={port} onAdd={player.add} onShare={onShare} />
        ) : tab === 'queue' ? (
          <div className={styles.list}>
            {!queue.length && <p className={styles.empty}>暂无待播歌曲，搜索后点歌加入</p>}
            {queue.map((song) => (
              <div className={styles.song} key={songKey(song)}>
                <div className={styles.songInfo}>
                  <strong>{song.name}</strong>
                  <span>{song.artist}</span>
                </div>
                <div className={styles.songActions}>
                  <MusicShareButton song={song} onShare={onShare} />
                  <Button
                    variant="secondary"
                    className={styles.remove ?? ''}
                    aria-label={`移除 ${song.name}`}
                    onClick={() => player.remove(songKey(song))}
                  >
                    <X size={16} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <MusicSearchResults
            controller={controller}
            enabled={open}
            idleMessage="搜索喜欢的歌曲，或直接听今日推荐"
            renderSongs={(songs) => (
              <MusicSongRows songs={songs} onAdd={player.add} onShare={onShare} />
            )}
          />
        )}
      </ScrollArea>
    </>
  );
}
