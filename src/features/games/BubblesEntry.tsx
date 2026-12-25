import { WindowLauncher } from '@/shared/ui/WindowLauncher';
import styles from './GameCatalog.module.css';

export function BubblesEntry({ onPlay, onWindow }: { onPlay: () => void; onWindow: () => void }) {
  return (
    <div className={styles.entry}>
      <button
        type="button"
        className={styles.stockCard}
        aria-label="打开海底泡泡龙"
        onClick={onPlay}
      >
        <div className={styles.bubblesArt} aria-hidden="true" />
        <div className={styles.stockCaption}>
          <div>
            <span>单人益智 · 弹射消除</span>
            <h3>海底泡泡龙</h3>
            <p>借墙反弹，连起同色泡泡，清空海湾</p>
          </div>
        </div>
      </button>
      <WindowLauncher
        className={styles.windowLauncher ?? ''}
        label="独立窗口打开海底泡泡龙"
        onClick={onWindow}
      />
    </div>
  );
}
