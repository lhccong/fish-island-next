import { useContext } from 'react';
import { Play } from 'lucide-react';
import type { CircleSong } from '@/domain/fish-circle';
import { Button } from '@/shared/ui/Button';
import { MediaDisc } from '@/shared/ui/MediaDisc';
import { CircleMusicContext } from './circle-music-context';
import styles from './MomentMusic.module.css';

export function MomentMusic({
  song,
  withImages,
  compact,
}: {
  song: CircleSong;
  withImages: boolean;
  compact: boolean;
}) {
  const music = useContext(CircleMusicContext);
  const play = {
    'aria-label': '播放音乐 ' + song.name,
    disabled: !music,
    onClick: () => music?.play(song),
  };
  return (
    <div className={styles.attachment} data-with-images={withImages || undefined}>
      {withImages ? (
        <Button variant="inline" className={styles.songLink ?? ''} {...play}>
          {song.name}
        </Button>
      ) : (
        <Button variant="secondary" className={styles.card ?? ''} data-compact={compact} {...play}>
          <MediaDisc size={compact ? 'small' : 'compact'}>
            {compact && <Play aria-hidden="true" />}
          </MediaDisc>
          <span className={styles.track}>
            <strong>{song.name}</strong>
            <span>{song.artist || '未知歌手'}</span>
          </span>
          {!compact && (
            <span className={styles.play} aria-hidden="true">
              <Play size={17} fill="currentColor" />
            </span>
          )}
        </Button>
      )}
    </div>
  );
}
