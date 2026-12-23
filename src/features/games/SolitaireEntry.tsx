import { WindowLauncher } from '@/shared/ui/WindowLauncher';
import styles from './GameCatalog.module.css';

export function SolitaireEntry({ onPlay, onWindow }: { onPlay: () => void; onWindow: () => void }) {
  return (
    <div className={styles.entry}>
      <button type="button" className={styles.stockCard} aria-label="打开摸鱼纸牌" onClick={onPlay}>
        <div aria-hidden="true" className={styles.solitaireArt} />
        <div className={styles.stockCaption}>
          <div>
            <span>单人接龙 · 本机存档</span>
            <h3>摸鱼纸牌</h3>
            <p>从 K 排到 A，带八群小鱼回家</p>
          </div>
        </div>
      </button>
      <WindowLauncher
        className={styles.windowLauncher ?? ''}
        label="独立窗口打开摸鱼纸牌"
        onClick={onWindow}
      />
    </div>
  );
}
