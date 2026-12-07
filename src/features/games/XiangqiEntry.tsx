import { WindowLauncher } from '@/shared/ui/WindowLauncher';
import styles from './GameCatalog.module.css';
import cover from './XiangqiEntry.module.css';

export function XiangqiEntry({ onPlay, onWindow }: { onPlay: () => void; onWindow: () => void }) {
  return (
    <div className={`${styles.entry} ${cover.entry}`}>
      <button type="button" className={styles.stockCard} aria-label="打开中国象棋" onClick={onPlay}>
        <div className={`${styles.stockArt} ${cover.art}`} aria-hidden="true">
          <div className={cover.grid}>
            <div className={cover.river}>
              <span>楚河</span>
              <span>漢界</span>
            </div>
            <span className={cover.black}>將</span>
            <span className={cover.red}>帥</span>
          </div>
        </div>
        <div className={styles.stockCaption}>
          <div>
            <h3>中国象棋</h3>
            <p>传统象棋与揭棋 · 人机、同屏、好友对弈</p>
          </div>
        </div>
      </button>
      <WindowLauncher
        className={styles.windowLauncher ?? ''}
        label="独立窗口打开中国象棋"
        onClick={onWindow}
      />
    </div>
  );
}
