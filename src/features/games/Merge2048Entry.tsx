import { WindowLauncher } from '@/shared/ui/WindowLauncher';
import styles from './GameCatalog.module.css';

const illustration = [
  0, 0, 0, 2, 0, 0, 0, 4, 8, 0, 0, 16, 32, 64, 0, 0, 0, 128, 256, 512, 0, 0, 0, 1024, 2048,
];

export function Merge2048Entry({ onPlay, onWindow }: { onPlay: () => void; onWindow: () => void }) {
  return (
    <div className={styles.entry}>
      <button type="button" className={styles.stockCard} aria-label="打开2048" onClick={onPlay}>
        <div className={`${styles.stockArt} ${styles.mergeArt}`} aria-hidden="true">
          <div className={styles.mergeIllustration}>
            {illustration.map((value, index) => (
              <div
                key={`${Math.floor(index / 5)}:${index % 5}`}
                data-tone={
                  value === 2048 ? 'goal' : value >= 256 ? 'high' : value ? 'low' : 'empty'
                }
              >
                {value || ''}
              </div>
            ))}
          </div>
        </div>
        <div className={styles.stockCaption}>
          <div>
            <h3>2048</h3>
            <p>合并同数字方块，随时继续本机对局</p>
          </div>
        </div>
      </button>
      <WindowLauncher
        className={styles.windowLauncher ?? ''}
        label="独立窗口打开2048"
        onClick={onWindow}
      />
    </div>
  );
}
