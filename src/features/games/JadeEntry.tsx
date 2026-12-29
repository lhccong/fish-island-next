import { WindowLauncher } from '@/shared/ui/WindowLauncher';
import styles from './GameCatalog.module.css';

export function JadeEntry({ onPlay, onWindow }: { onPlay: () => void; onWindow: () => void }) {
  return (
    <div className={styles.entry}>
      <button type="button" className={styles.stockCard} aria-label="打开一刀暴富" onClick={onPlay}>
        <div className={styles.jadeArt} aria-hidden="true" />
        <div className={styles.stockCaption}>
          <div>
            <span>赌石模拟器 · 单人经营</span>
            <h3>一刀暴富</h3>
            <p>打灯看料，磨掉石皮，看看藏着什么玉</p>
          </div>
        </div>
      </button>
      <WindowLauncher
        className={styles.windowLauncher ?? ''}
        label="独立窗口打开一刀暴富"
        onClick={onWindow}
      />
    </div>
  );
}
