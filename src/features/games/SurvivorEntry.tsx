import { WindowLauncher } from '@/shared/ui/WindowLauncher';
import styles from './GameCatalog.module.css';

export function SurvivorEntry({ onPlay, onWindow }: { onPlay: () => void; onWindow: () => void }) {
  return (
    <div className={styles.entry}>
      <button
        type="button"
        className={styles.stockCard}
        aria-label="打开摸鱼幸存者"
        onClick={onPlay}
      >
        <div className={styles.survivorArt} aria-hidden="true" />
        <div className={styles.stockCaption}>
          <div>
            <span>单人肉鸽 · 海克斯强化</span>
            <h3>摸鱼幸存者</h3>
            <p>挑战 50 关，或在无尽怪潮中刷新纪录</p>
          </div>
        </div>
      </button>
      <WindowLauncher
        className={styles.windowLauncher ?? ''}
        label="独立窗口打开摸鱼幸存者"
        onClick={onWindow}
      />
    </div>
  );
}
