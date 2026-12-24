import { WindowLauncher } from '@/shared/ui/WindowLauncher';
import styles from './GameCatalog.module.css';

export function TownEntry({ onPlay, onWindow }: { onPlay: () => void; onWindow: () => void }) {
  return (
    <div className={styles.entry}>
      <button type="button" className={styles.stockCard} aria-label="打开摸鱼小镇" onClick={onPlay}>
        <div aria-hidden="true" className={styles.townArt} />
        <div className={styles.stockCaption}>
          <div>
            <span>模拟经营 · 登录后同步</span>
            <h3>摸鱼小镇</h3>
            <p>建造街区，培养员工，和小猫一起开店</p>
          </div>
        </div>
      </button>
      <WindowLauncher
        className={styles.windowLauncher ?? ''}
        label="独立窗口打开摸鱼小镇"
        onClick={onWindow}
      />
    </div>
  );
}
