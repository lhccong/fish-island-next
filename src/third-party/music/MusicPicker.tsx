import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { songKey, type MusicPort, type MusicSource, type Song } from './domain';
import { createMusicSearch } from './search-controller';
import { MusicSearchForm } from './MusicSearchForm';
import { MusicSearchResults } from './MusicSearchResults';
import styles from './Music.module.css';

export function MusicPicker({
  port,
  selected,
  onSelect,
}: {
  port: MusicPort;
  selected?: Song;
  onSelect: (song: Song) => void;
}) {
  const [controller] = useState(() => createMusicSearch(port));
  const [source, setSource] = useState<MusicSource>(selected?.source ?? 'netease');
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => {
    controller.activate();
    return () => controller.dispose();
  }, [controller]);

  function search(next: MusicSource, keyword: string) {
    if (viewport.current) viewport.current.scrollTop = 0;
    controller.search(next, keyword);
  }

  return (
    <>
      <MusicSearchForm
        picker
        source={source}
        onSearch={(keyword) => search(source, keyword)}
        onSourceChange={(next, keyword) => {
          setSource(next);
          search(next, keyword);
        }}
      />
      <ScrollArea
        gutter="reserved"
        fillContent
        viewportRef={viewport}
        label="选歌结果"
        className={styles.pickerResults ?? ''}
      >
        <MusicSearchResults
          controller={controller}
          enabled
          idleMessage="输入歌名或歌手，查找想分享的音乐"
          renderSongs={(songs) =>
            songs.map((song) => {
              const chosen = selected && songKey(song) === songKey(selected);
              return (
                <div className={styles.song} key={songKey(song)}>
                  <div className={styles.songInfo}>
                    <strong>{song.name}</strong>
                    <span>{song.artist || '未知歌手'}</span>
                  </div>
                  <Button
                    variant="secondary"
                    aria-label={chosen ? '已选 ' + song.name : '选择 ' + song.name}
                    disabled={chosen}
                    onClick={() => onSelect(song)}
                  >
                    {chosen ? '已选' : '选择'}
                  </Button>
                </div>
              );
            })
          }
        />
      </ScrollArea>
    </>
  );
}
