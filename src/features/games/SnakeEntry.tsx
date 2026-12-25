import { WindowLauncher } from '@/shared/ui/WindowLauncher';
import styles from './GameCatalog.module.css';

export function SnakeEntry({ onPlay, onWindow }: { onPlay: () => void; onWindow: () => void }) {
  return (
    <div className={styles.entry}>
      <button type="button" className={styles.stockCard} aria-label="打开贪吃蛇" onClick={onPlay}>
        <div className={styles.snakeArt} aria-hidden="true" />
        <div className={styles.stockCaption}>
          <div>
            <span>单人街机 · 本机存档</span>
            <h3>贪吃蛇</h3>
            <p>吃掉苹果，躲开墙壁和自己的尾巴</p>
          </div>
        </div>
      </button>
      <WindowLauncher
        className={styles.windowLauncher ?? ''}
        label="独立窗口打开贪吃蛇"
        onClick={onWindow}
      />
    </div>
  );
}
