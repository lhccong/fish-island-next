import { WindowLauncher } from '@/shared/ui/WindowLauncher';
import styles from './GameCatalog.module.css';
import art from './ScratchEntry.module.css';

export function ScratchEntry({ onPlay, onWindow }: { onPlay: () => void; onWindow: () => void }) {
  return (
    <div className={styles.entry}>
      <button
        type="button"
        className={styles.stockCard}
        aria-label="打开摸鱼刮刮乐"
        onClick={onPlay}
      >
        <div className={styles.stockArt + ' ' + art.cover} aria-hidden="true">
          <div className={art.ticket}>
            摸鱼刮刮乐<div className={art.foil}>★ ★ ★</div>
          </div>
        </div>
        <div className={styles.stockCaption}>
          <div>
            <span>休闲 · 登录后用积分刮奖</span>
            <h3>摸鱼刮刮乐</h3>
            <p>刮开银漆，试试今天的锦鲤运</p>
          </div>
        </div>
      </button>
      <WindowLauncher
        className={styles.windowLauncher ?? ''}
        label="独立窗口打开摸鱼刮刮乐"
        onClick={onWindow}
      />
    </div>
  );
}
