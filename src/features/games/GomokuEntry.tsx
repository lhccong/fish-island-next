import { Grid3X3 } from 'lucide-react';
import { WindowLauncher } from '@/shared/ui/WindowLauncher';
import styles from './GameCatalog.module.css';

export function GomokuEntry({ onPlay, onWindow }: { onPlay: () => void; onWindow: () => void }) {
  return (
    <div className={styles.entry}>
      <button type="button" className={styles.stockCard} onClick={onPlay} aria-label="打开五子棋">
        <div className={styles.stockArt} aria-hidden="true">
          <span>FISH ISLAND GOMOKU</span>
          <h3>
            一人一手，
            <br />
            闲暇有对手。
          </h3>
          <Grid3X3 size={100} strokeWidth={1} />
          <p>联机对局 · 单机练习</p>
        </div>
        <div className={styles.stockCaption}>
          <div>
            <span>好友房间 · 公共聊天邀请</span>
            <h3>五子棋</h3>
            <p>执黑先行，和岛友来一场五连对决</p>
          </div>
        </div>
      </button>
      <WindowLauncher
        className={styles.windowLauncher ?? ''}
        label="独立窗口打开五子棋"
        onClick={onWindow}
      />
    </div>
  );
}
