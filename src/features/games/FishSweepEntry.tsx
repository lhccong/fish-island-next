import { WindowLauncher } from '@/shared/ui/WindowLauncher';
import styles from './GameCatalog.module.css';

export function FishSweepEntry({ onPlay, onWindow }: { onPlay: () => void; onWindow: () => void }) {
  return (
    <div className={styles.entry}>
      <button type="button" className={styles.stockCard} aria-label="打开扫鱼" onClick={onPlay}>
        <div aria-hidden="true" className={styles.fishSweepArt} />
        <div className={styles.stockCaption}>
          <div>
            <span>单人推理 · 三片海域</span>
            <h3>扫鱼</h3>
            <p>循着数字放浮标，别惊动小鱼</p>
          </div>
        </div>
      </button>
      <WindowLauncher
        className={styles.windowLauncher ?? ''}
        label="独立窗口打开扫鱼"
        onClick={onWindow}
      />
    </div>
  );
}
