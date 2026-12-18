import { Castle, Crown } from 'lucide-react';
import type { Challenger, TowerProgress } from '@/domain/pet';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { PetSprite } from './PetSprite';
import styles from './Tower.module.css';

export function TowerScene({
  floor,
  guard,
  progress,
}: {
  floor: number | null;
  guard: Challenger | null;
  progress?: TowerProgress;
}) {
  const completed = progress?.completed;
  const title = completed ? '已登临塔顶' : floor ? `向第 ${floor} 层进发` : '等待开放';
  return (
    <div className={styles.scene}>
      <div className={styles.level}>
        <div className={styles.crest}>
          <Castle size={19} aria-hidden="true" />
          试炼之塔
        </div>
        <h3 aria-label={progress ? title : undefined}>
          {completed || !floor ? (
            title
          ) : (
            <>
              第 <strong>{floor}</strong> 层
            </>
          )}
        </h3>
        {progress && (
          <>
            <div className={styles.record}>
              已通关 {progress.floor}
              {progress.maxOpenFloor > 0 && ` / ${progress.maxOpenFloor}`} 层
            </div>
            {progress.maxOpenFloor > 0 && (
              <div className={styles.meter} aria-hidden="true">
                <span
                  style={{
                    width: `${Math.min(100, (progress.floor / progress.maxOpenFloor) * 100)}%`,
                  }}
                />
              </div>
            )}
            {!completed && <small>每日最多挑战 10 次</small>}
          </>
        )}
      </div>
      {(guard || completed) && (
        <div className={styles.guard}>
          <div className={styles.seal}>
            {guard ? (
              <PetSprite
                url={guard.url}
                name={guard.name}
                size={112}
                loadingFallback={<LoadingIndicator compact>加载中…</LoadingIndicator>}
              />
            ) : (
              <Crown size={50} aria-hidden="true" />
            )}
          </div>
          <h3>{guard?.name ?? '全部通关'}</h3>
        </div>
      )}
    </div>
  );
}
