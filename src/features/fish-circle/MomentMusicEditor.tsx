import { useContext, useRef, useState, type ReactNode } from 'react';
import { Music2, X } from 'lucide-react';
import type { CircleSong } from '@/domain/fish-circle';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { CircleMusicContext } from './circle-music-context';
import styles from './MomentMusic.module.css';

export function MomentMusicEditor({
  song,
  disabled,
  onChange,
  imagePreview,
  children,
}: {
  song?: CircleSong;
  disabled: boolean;
  onChange: (song?: CircleSong) => void;
  imagePreview: ReactNode;
  children: ReactNode;
}) {
  const music = useContext(CircleMusicContext);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const action = song ? '更换音乐' : '添加音乐';
  return (
    <>
      {imagePreview}
      {song && (
        <div className={styles.preview}>
          <Music2 size={18} aria-hidden="true" />
          <div className={styles.track}>
            <strong>{song.name}</strong>
            <span>{song.artist || '未知歌手'}</span>
          </div>
          <Button
            variant="secondary"
            className={styles.icon ?? ''}
            aria-label="移除音乐"
            title="移除音乐"
            disabled={disabled}
            onClick={() => {
              onChange();
              trigger.current?.focus();
            }}
          >
            <X size={16} aria-hidden="true" />
          </Button>
        </div>
      )}
      <div className={styles.tools}>
        {music && (
          <Button
            ref={trigger}
            variant="secondary"
            className={styles.icon ?? ''}
            aria-label={action}
            title={action}
            disabled={disabled}
            onClick={() => setOpen(true)}
          >
            <Music2 size={18} aria-hidden="true" />
          </Button>
        )}
        {children}
      </div>
      {open && music && (
        <Dialog
          open
          layer="nested"
          returnFocusRef={trigger}
          onOpenChange={setOpen}
          title="选择音乐"
          description="选择一首歌曲添加到动态。"
          hideDescription
          className={styles.picker ?? ''}
          showCloseAction={false}
          dismissLabel="关闭选歌"
        >
          <music.Picker
            {...(song ? { selected: song } : {})}
            onSelect={(next) => {
              onChange(next);
              setOpen(false);
            }}
          />
        </Dialog>
      )}
    </>
  );
}
