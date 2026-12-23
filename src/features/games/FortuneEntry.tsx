import { WindowLauncher } from '@/shared/ui/WindowLauncher';
import styles from './GameCatalog.module.css';

export function FortuneEntry({ onPlay, onWindow }: { onPlay: () => void; onWindow: () => void }) {
  return (
    <div className={styles.entry}>
      <button
        type="button"
        className={styles.stockCard}
        aria-label="打开每日摸鱼运势"
        onClick={onPlay}
      >
        <div aria-hidden="true" className={styles.fortuneArt}>
          今日宜摸鱼？
        </div>
        <div className={styles.stockCaption}>
          <div>
            <span>每日一签 · 单人休闲</span>
            <h3>每日摸鱼运势</h3>
            <p>一键抽取今日签，解锁 60 种摸鱼运势</p>
          </div>
        </div>
      </button>
      <WindowLauncher
        className={styles.windowLauncher ?? ''}
        label="独立窗口打开每日摸鱼运势"
        onClick={onWindow}
      />
    </div>
  );
}
