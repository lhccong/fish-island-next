import { memo, useState } from 'react';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import styles from './IslandShore.module.css';

const glints = [
  [18, 27],
  [34, 33],
  [40, 26],
  [57, 30],
  [70, 24],
  [77, 33],
  [12, 85],
  [24, 90],
  [36, 97],
  [63, 94],
  [72, 86],
  [89, 92],
];

// Keep decorative layers independent of the actor's movement frames.
export const IslandShore = memo(function IslandShore() {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  return (
    <div className={styles.shore}>
      {status !== 'error' && (
        <img
          src="/assets/pet/moyu-shore.webp"
          alt=""
          draggable={false}
          onLoad={() => setStatus('ready')}
          onError={() => setStatus('error')}
        />
      )}
      {status === 'loading' && <LoadingIndicator compact>正在加载海岸…</LoadingIndicator>}
      <div aria-hidden="true" className={styles.effects}>
        {status === 'ready' && <span className={styles.beacon} />}
        <span className={styles.meteor} />
        <svg viewBox="0 0 120 35" className={styles.flock}>
          <path d="M1 17q10-2 15 6 4-10 16-11-11 4-15 16-6-9-16-11ZM43 4q7 0 10 4 3-6 12-7-8 3-11 11-4-6-11-8Zm30 20q10-2 19 5 5-10 17-9-10 2-16 14-7-9-20-10Z" />
        </svg>
        {glints.map(([x, y], index) => (
          <span
            key={x}
            className={styles.glint}
            style={{ left: x + '%', top: y + '%', animationDelay: -index * 0.7 + 's' }}
          />
        ))}
        {[5, 13, 21, 39, 65, 79, 87, 94].map((x, index) => (
          <span
            key={x}
            className={styles.bubble}
            style={{ left: x + '%', animationDelay: -index * 2.2 + 's' }}
          />
        ))}
      </div>
    </div>
  );
});
