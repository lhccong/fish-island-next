import { WindowLauncher } from '@/shared/ui/WindowLauncher';
import styles from './GameCatalog.module.css';

export function HuarongEntry({ onPlay, onWindow }: { onPlay: () => void; onWindow: () => void }) {
  return (
    <div className={styles.entry}>
      <button
        type="button"
        className={styles.stockCard}
        aria-label="打开摸鱼华容道"
        onClick={onPlay}
      >
        <div className={styles.huarongArt} aria-hidden="true" />
        <div className={styles.stockCaption}>
          <div>
            <span>单人益智 · 海底滑块</span>
            <h3>摸鱼华容道</h3>
            <p>挪开贝壳和伙伴，送小鱼回大海</p>
          </div>
        </div>
      </button>
      <WindowLauncher
        className={styles.windowLauncher ?? ''}
        label="独立窗口打开摸鱼华容道"
        onClick={onWindow}
      />
    </div>
  );
}
