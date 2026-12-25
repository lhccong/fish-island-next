import { useState } from 'react';
import { Star } from 'lucide-react';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { WindowLauncher } from '@/shared/ui/WindowLauncher';
import styles from './GameCatalog.module.css';

export function MatchThreeEntry({
  onPlay,
  onWindow,
}: {
  onPlay: () => void;
  onWindow: () => void;
}) {
  const [cover, setCover] = useState<'loading' | 'ready' | 'failed'>('loading');
  return (
    <div className={styles.entry}>
      <button
        type="button"
        className={styles.stockCard}
        aria-label="打开海岛消消乐"
        onClick={onPlay}
      >
        <div className={styles.matchThreeArt}>
          {cover === 'loading' && <LoadingIndicator>正在加载封面…</LoadingIndicator>}
          {cover === 'failed' ? (
            <span aria-hidden="true">
              <Star />
              <Star />
              <Star />
            </span>
          ) : (
            <img
              src="/assets/match-three.svg"
              alt=""
              hidden={cover !== 'ready'}
              onLoad={() => setCover('ready')}
              onError={() => setCover('failed')}
            />
          )}
        </div>
        <div className={styles.stockCaption}>
          <div>
            <span>单人益智 · 限步闯关</span>
            <h3>海岛消消乐</h3>
            <p>凑齐三只海洋伙伴，连锁消除冲高分</p>
          </div>
        </div>
      </button>
      <WindowLauncher
        className={styles.windowLauncher ?? ''}
        label="独立窗口打开海岛消消乐"
        onClick={onWindow}
      />
    </div>
  );
}
